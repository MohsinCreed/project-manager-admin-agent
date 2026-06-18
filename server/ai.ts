// Provider-abstracted transcript extraction. AI_PROVIDER switches between the
// hosted Claude backend and a local Ollama backend. Three separate extraction
// functions each have a focused prompt and schema:
//   extractSummary          — meeting overview, key points, decisions, action items
//   extractRequirements     — typed customer requirements with source quotes
//   extractBusinessProcesses — single markdown document written/merged per customer
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { HttpError } from "./crud.ts";

// ---------- Shared types ----------

// ---------- Summary ----------

const summarySchema = z.object({
  overview: z.string(),
  keyPoints: z.array(z.string()),
  decisions: z.array(z.string()),
  actionItems: z.array(z.string()),
});
export type SummaryResult = z.infer<typeof summarySchema>;

const SUMMARY_SYSTEM = `Extract a structured summary from the meeting transcript.

Return these four fields:
1. overview — 1-2 sentences: what the meeting was about and what was achieved
2. keyPoints — list of main topics discussed (short phrase each)
3. decisions — list of concrete decisions made (full sentence each)
4. actionItems — list of agreed follow-up tasks (format: "Owner: task")

Rules:
- Only include information explicitly stated in the transcript
- Use an empty array [] for any section with nothing to report
- Do NOT include feature requests or requirements here — summary only

Output ONLY a raw JSON object matching the schema. No markdown fences, no explanation.`;

// ---------- Requirements ----------

const requirementSchema = z.object({
  type: z.enum(["custom_req", "change_req", "feedback"]),
  name: z.string(),
  sourceText: z.string(),
  description: z.string(),
});
const requirementsSchema = z.object({ requirements: z.array(requirementSchema) });
export type RequirementsResult = z.infer<typeof requirementsSchema>;

const REQUIREMENTS_SYSTEM = `Extract every customer requirement and piece of feedback from the transcript.

For each item, return four fields:
1. type — choose exactly one:
   "custom_req"  → customer wants something NEW that does not exist in the product yet
   "change_req"  → customer wants to MODIFY or improve something that already exists
   "feedback"    → customer expressed an opinion or reaction (positive/negative), not a new request
2. name — 3-8 word title summarising this item
3. sourceText — exact quote(s) from the transcript; join multiple quotes with " [...] "
4. description — 1-3 sentences explaining what the customer wants or expressed, and why

Rules:
- Only extract items explicitly stated in the transcript
- Never infer or assume requirements not directly said
- If nothing found, return { "requirements": [] }

Output ONLY a raw JSON object matching the schema. No markdown fences, no explanation.`;

// ---------- Business processes ----------

const bpSchema = z.object({ content: z.string() });

const BP_SYSTEM = `Write a single markdown document describing the customer's business processes based on the transcript.

## Who to extract from
The attendees list will identify meeting participants. Some are Joblogic employees (sales, consultants, product team) — they ask questions and present features. The rest are the customer's staff — they describe their current workflows, tools, and pain points.

Only extract business process information from what the **customer's own staff** say. Ignore anything said by Joblogic employees unless it is them confirming or paraphrasing something the customer stated. If you cannot tell who said something, only include it if it clearly describes the customer's existing operations (not Joblogic's product).

## Document structure
- Use ## for each process name as a heading
- Use bullet points and **bold** for key details
- Write in third person: "The customer...", "Engineers are assigned..."
- Be specific and factual — this is reference documentation

## Merging with existing documentation
If existing documentation is provided:
- Preserve all existing content
- Add new detail where it fits naturally (not always at the bottom)
- Only replace a detail if the transcript directly contradicts it

Write the full markdown document as the value of the \"content\" field. No code fences inside the content.`;

// ---------- Helpers ----------

function userPrompt(transcript: string, attendees: string[]): string {
  const list = attendees.length ? attendees.join(", ") : "(none recorded)";
  return `Attendees: ${list}\n\nTranscript:\n${transcript}`;
}

function bpUserPrompt(transcript: string, existingDoc: string, attendees: string[]): string {
  const attendeeList = attendees.length ? attendees.join(", ") : "(none recorded)";
  const existingSection = existingDoc.trim()
    ? `## Existing documentation\n\n${existingDoc}`
    : "## Existing documentation\n\n(none yet — this is the first meeting)";
  return `Attendees: ${attendeeList}\n\n${existingSection}\n\n## New meeting transcript\n\n${transcript}`;
}

// ---------- Provider dispatch ----------

type Provider = "claude" | "ollama";

function getProvider(): Provider {
  const p = process.env.AI_PROVIDER ?? "claude";
  if (p !== "claude" && p !== "ollama") throw new HttpError(500, `Unsupported AI_PROVIDER: ${p}`);
  return p;
}

async function callClaude<T>(
  schema: z.ZodType<T>,
  systemPrompt: string,
  userMessage: string,
): Promise<T> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new HttpError(500, "ANTHROPIC_API_KEY is not configured");
  }
  const client = new Anthropic();
  let response;
  try {
    response = await client.messages.parse({
      model: "claude-sonnet-4-6",
      max_tokens: 4096,
      system: systemPrompt,
      output_config: { format: zodOutputFormat(schema) },
      messages: [{ role: "user", content: userMessage }],
    });
  } catch (err) {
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
  if (!parsed) throw new HttpError(502, "The model returned an unparseable response");
  return parsed;
}

async function callOllama<T>(
  schema: z.ZodType<T>,
  systemPrompt: string,
  userMessage: string,
): Promise<T> {
  const baseUrl = (process.env.OLLAMA_BASE_URL ?? "http://localhost:11434").replace(/\/+$/, "");
  const model = process.env.OLLAMA_MODEL;
  if (!model) throw new HttpError(500, "OLLAMA_MODEL is not configured — set it in .env");

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model,
        stream: false,
        think: false,
        format: z.toJSONSchema(schema),
        options: { temperature: 0, num_predict: -1 },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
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

  const data = (await res.json()) as {
    message?: { content?: string; thinking?: string };
  };
  let content = (data.message?.content ?? "").trim();
  // Strip markdown code fences the model may wrap around the JSON
  content = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  if (!content) {
    throw new HttpError(502, "Ollama returned an empty response (model produced no content after thinking)");
  }

  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    // Some models ignore the JSON schema constraint and return the inner value
    // directly (e.g. raw markdown instead of {"content":"..."}). Try wrapping.
    const wrapped = { content: content };
    const wrappedResult = (schema as z.ZodType<T>).safeParse(wrapped);
    if (wrappedResult.success) {
      return wrappedResult.data;
    }
    throw new HttpError(502, `Ollama returned non-JSON content: ${content.slice(0, 200)}`);
  }
  const result = (schema as z.ZodType<T>).safeParse(raw);
  if (!result.success) {
    throw new HttpError(502, `Ollama response did not match the expected schema: ${result.error.message.slice(0, 200)}`);
  }
  return result.data;
}

async function call<T>(schema: z.ZodType<T>, systemPrompt: string, userMessage: string): Promise<T> {
  const provider = getProvider();
  return provider === "claude"
    ? callClaude(schema, systemPrompt, userMessage)
    : callOllama(schema, systemPrompt, userMessage);
}

// ---------- Public API ----------

export async function extractSummary(transcript: string, attendees: string[]): Promise<SummaryResult> {
  return call(summarySchema, SUMMARY_SYSTEM, userPrompt(transcript, attendees));
}

export async function extractRequirements(
  transcript: string,
  attendees: string[],
): Promise<RequirementsResult> {
  return call(requirementsSchema, REQUIREMENTS_SYSTEM, userPrompt(transcript, attendees));
}

export async function extractBusinessProcesses(
  transcript: string,
  existingDoc: string,
  attendees: string[],
): Promise<string> {
  const result = await call(bpSchema, BP_SYSTEM, bpUserPrompt(transcript, existingDoc, attendees));
  return result.content;
}

/** Render a SummaryResult as the markdown stored in Meeting.summary. */
export function formatSummary(result: SummaryResult): string {
  const section = (title: string, lines: string[]): string =>
    `## ${title}\n${lines.length ? lines.map((l) => `- ${l}`).join("\n") : "- (none)"}`;
  return [
    `## Overview\n${result.overview || "(none)"}`,
    section("Key Points", result.keyPoints),
    section("Decisions Made", result.decisions),
    section("Action Items", result.actionItems),
  ].join("\n\n");
}
