// Provider-abstracted transcript extraction. AI_PROVIDER switches between the
// hosted Claude backend and a local Ollama backend; callers depend only on the
// shape of TranscriptResult, not the provider that produced it.
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { HttpError } from "./crud.ts";

const requirementSchema = z.object({
  type: z.enum(["feedback", "custom_req", "misc"]),
  description: z.string(),
});

const transcriptSchema = z.object({
  overview: z.string(),
  keyPoints: z.array(z.string()),
  decisions: z.array(z.string()),
  actionItems: z.array(z.string()),
  requirements: z.array(requirementSchema),
});

export type TranscriptResult = z.infer<typeof transcriptSchema>;

export interface ProcessInput {
  transcript: string;
  attendees: string[];
}

const SYSTEM_PROMPT = `You analyze meeting transcripts for a B2B software team.
Read the transcript and the attendee list, then produce a structured analysis:
- overview: one short paragraph summarizing the meeting.
- keyPoints: the main discussion points.
- decisions: concrete decisions that were made.
- actionItems: follow-up tasks agreed in the meeting.
- requirements: customer/product requirements raised. Classify each as:
  "feedback" (an opinion or reaction to something existing),
  "custom_req" (a request for new/custom functionality), or
  "misc" (anything else worth tracking). Give each a short description.
Only include items genuinely supported by the transcript; use empty arrays when
a section has nothing.`;

/** Compose the user-facing message from the attendee list + transcript body. */
function userPrompt(transcript: string, attendees: string[]): string {
  const attendeeList = attendees.length ? attendees.join(", ") : "(none recorded)";
  return `Attendees: ${attendeeList}\n\nTranscript:\n${transcript}`;
}

/** Extract structured meeting analysis from a transcript via the configured provider. */
export async function processTranscript({
  transcript,
  attendees,
}: ProcessInput): Promise<TranscriptResult> {
  const provider = process.env.AI_PROVIDER ?? "claude";
  switch (provider) {
    case "claude":
      return processWithClaude(transcript, attendees);
    case "ollama":
      return processWithOllama(transcript, attendees);
    default:
      throw new HttpError(500, `Unsupported AI_PROVIDER: ${provider}`);
  }
}

/** Hosted Claude backend via the official Anthropic SDK + structured outputs. */
async function processWithClaude(
  transcript: string,
  attendees: string[],
): Promise<TranscriptResult> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new HttpError(500, "ANTHROPIC_API_KEY is not configured");
  }

  const client = new Anthropic();

  let response;
  try {
    response = await client.messages.parse({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      output_config: { format: zodOutputFormat(transcriptSchema) },
      messages: [{ role: "user", content: userPrompt(transcript, attendees) }],
    });
  } catch (err) {
    // Surface upstream API failures (bad key, rate limit, overload) with a clear
    // message instead of letting them fall through as a generic 500.
    if (err instanceof Anthropic.AuthenticationError) {
      throw new HttpError(502, "Anthropic rejected the API key (invalid x-api-key)");
    }
    if (err instanceof Anthropic.APIError) {
      throw new HttpError(502, `Anthropic API error (${err.status}): ${err.message}`);
    }
    throw err;
  }

  if (response.stop_reason === "refusal") {
    throw new HttpError(422, "The model declined to process this transcript");
  }
  const parsed = response.parsed_output;
  if (!parsed) {
    throw new HttpError(502, "The model returned an unparseable response");
  }
  return parsed;
}

// JSON Schema fed to Ollama's structured-output `format` field so the local
// model is constrained to the same shape Claude returns. Built once from the zod
// schema (zod v4 ships toJSONSchema natively).
const ollamaFormat = z.toJSONSchema(transcriptSchema);

/** Local Ollama backend via its native /api/chat endpoint with JSON-schema output. */
async function processWithOllama(
  transcript: string,
  attendees: string[],
): Promise<TranscriptResult> {
  const baseUrl = (process.env.OLLAMA_BASE_URL ?? "http://localhost:11434").replace(/\/+$/, "");
  const model = process.env.OLLAMA_MODEL;
  if (!model) {
    throw new HttpError(500, "OLLAMA_MODEL is not configured — set it in .env");
  }

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model,
        stream: false,
        format: ollamaFormat,
        options: { temperature: 0 },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt(transcript, attendees) },
        ],
      }),
    });
  } catch {
    throw new HttpError(502, `Could not reach Ollama at ${baseUrl} — is it running?`);
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    if (res.status === 404) {
      throw new HttpError(502, `Ollama model "${model}" not found — run: ollama pull ${model}`);
    }
    throw new HttpError(502, `Ollama error (${res.status}): ${detail.slice(0, 300) || res.statusText}`);
  }

  const data = (await res.json()) as { message?: { content?: string } };
  const content = data.message?.content;
  if (!content) {
    throw new HttpError(502, "Ollama returned an empty response");
  }

  // With a JSON schema format, content is a JSON string matching the schema.
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new HttpError(502, "Ollama returned an unparseable (non-JSON) response");
  }
  const result = transcriptSchema.safeParse(parsed);
  if (!result.success) {
    throw new HttpError(502, "Ollama response did not match the expected schema");
  }
  return result.data;
}

/** Render the structured analysis as the plain text stored in Meeting.summary. */
export function formatSummary(result: TranscriptResult): string {
  const section = (title: string, lines: string[]): string =>
    `## ${title}\n${lines.length ? lines.map((l) => `- ${l}`).join("\n") : "- (none)"}`;

  return [
    `## Overview\n${result.overview || "(none)"}`,
    section("Key Points", result.keyPoints),
    section("Decisions Made", result.decisions),
    section("Action Items", result.actionItems),
    section(
      "Requirements",
      result.requirements.map((r) => `[${r.type}] ${r.description}`),
    ),
  ].join("\n\n");
}
