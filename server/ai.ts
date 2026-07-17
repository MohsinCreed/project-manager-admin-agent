// Provider-abstracted transcript extraction. AI_PROVIDER switches between the
// hosted Claude backend and a local Ollama backend. Three separate extraction
// functions each have a focused prompt and schema:
//   extractSummary          — meeting overview, key points, decisions, action items
//   extractRequirements     — typed customer requirements with source quotes
//   extractBusinessProcesses — single markdown document written/merged per customer
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { Agent, fetch as undiciFetch } from "undici";
import type { TextPromptClient } from "langfuse";
import { HttpError } from "./crud.ts";
import { getLangfuse } from "./langfuse.ts";

// Ollama thinking can take several minutes — disable undici's default timeouts
const ollamaDispatcher = new Agent({ headersTimeout: 0, bodyTimeout: 0 });

// ---------- Shared types ----------

// ---------- Summary ----------

const summarySchema = z.object({
  overview: z.string(),
  keyPoints: z.array(z.string()),
  decisions: z.array(z.string()),
  actionItems: z.array(z.string()),
});
export type SummaryResult = z.infer<typeof summarySchema>;

// ---------- Requirements ----------

const requirementSchema = z.object({
  type: z.enum(["custom_req", "change_req", "feedback"]),
  name: z.string(),
  sourceText: z.string(),
  description: z.string(),
  classification: z.enum(["standard", "config", "custom", "roadmap", "out_of_scope"]),
  priority: z.enum(["low", "medium", "high"]),
  confidence: z.number().min(0).max(1),
});
const requirementsSchema = z.object({ requirements: z.array(requirementSchema) });
export type RequirementsResult = z.infer<typeof requirementsSchema>;

// ---------- Match: use cases ----------

const useCaseMatchSchema = z.object({
  matches: z.array(
    z.object({ itemId: z.string(), useCaseId: z.string().nullable() }),
  ),
});
export type UseCaseMatchResult = z.infer<typeof useCaseMatchSchema>;

// ---------- Match: capabilities ----------

const capabilityMatchSchema = z.object({
  matches: z.array(
    z.object({ itemId: z.string(), capabilityName: z.string().nullable() }),
  ),
});
export type CapabilityMatchResult = z.infer<typeof capabilityMatchSchema>;

// Inputs the match functions receive from the endpoints.
export type MatchRequirement = {
  id: string;
  name: string | null;
  rawText: string;
  interpretedText: string | null;
};
export type MatchUseCase = {
  id: string;
  useCaseNumber: string | null;
  name: string;
  summary: string | null;
};

// ---------- Business processes ----------

const bpSchema = z.object({ content: z.string() });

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

function useCaseMatchUserPrompt(useCases: MatchUseCase[], requirements: MatchRequirement[]): string {
  const ucLines = useCases
    .map((u) => {
      const num = u.useCaseNumber ? `${u.useCaseNumber} — ` : "";
      return `- id: ${u.id}\n  name: ${num}${u.name}\n  summary: ${u.summary?.trim() || "(no summary)"}`;
    })
    .join("\n");
  const reqLines = requirements
    .map((r) => `- itemId: ${r.id}\n  name: ${r.name ?? "(untitled)"}\n  rawText: ${r.rawText}\n  interpreted: ${r.interpretedText ?? "(none)"}`)
    .join("\n");
  return `## Use cases\n${ucLines || "(none)"}\n\n## Requirements to match\n${reqLines || "(none)"}`;
}

function capabilityMatchUserPrompt(capabilitiesDoc: string, requirements: MatchRequirement[]): string {
  const reqLines = requirements
    .map((r) => `- itemId: ${r.id}\n  name: ${r.name ?? "(untitled)"}\n  rawText: ${r.rawText}\n  interpreted: ${r.interpretedText ?? "(none)"}`)
    .join("\n");
  return `## Capabilities document\n\n${capabilitiesDoc.trim() || "(empty)"}\n\n## Requirements to match\n${reqLines || "(none)"}`;
}

// ---------- Provider dispatch ----------

type Provider = "claude" | "ollama";
type LangfuseContext = { sessionId?: string; userId?: string };

function getProvider(): Provider {
  const p = process.env.AI_PROVIDER ?? "claude";
  if (p !== "claude" && p !== "ollama") throw new HttpError(500, `Unsupported AI_PROVIDER: ${p}`);
  return p;
}

// ---------- System prompts (Langfuse is the single source of truth) ----------

// Fetched from Langfuse on every extraction. The Langfuse SDK caches prompts
// in-process with a default 60s TTL (stale-while-revalidate), so a prompt
// promoted to `production` in Langfuse takes effect within ~60s with no
// restart. No hardcoded fallback — a missing prompt (or absent Langfuse
// client) is a hard error.
//
// Returns the whole TextPromptClient (not just `.prompt`) so callers can both
// read the raw text (`.prompt`) and link it to the generation span
// (`generation({ prompt })`), which is what associates a run with its prompt
// version in the Langfuse UI.
async function getSystemPrompt(name: string): Promise<TextPromptClient> {
  const lf = getLangfuse();
  if (!lf) {
    throw new HttpError(
      500,
      `Prompt ${name} not found in Langfuse. Ensure it is created before running extractions.`,
    );
  }
  try {
    const prompt = await lf.getPrompt(name); // TextPromptClient; SDK-cached (60s TTL)
    return prompt; // .prompt is the raw system-prompt text (no {{variables}} today)
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(
      500,
      `Prompt ${name} not found in Langfuse. Ensure it is created before running extractions.`,
    );
  }
}

async function callClaude<T>(
  schema: z.ZodType<T>,
  systemPrompt: string,
  userMessage: string,
  name = "llm-call",
  context?: LangfuseContext,
  prompt?: TextPromptClient,
): Promise<T> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new HttpError(500, "ANTHROPIC_API_KEY is not configured");
  }
  const client = new Anthropic();
  const MODEL = "claude-sonnet-4-6";
  const lf = getLangfuse();
  const trace = lf?.trace({ name, input: userMessage, ...context });
  const generation = trace?.generation({
    name,
    model: MODEL,
    prompt, // links this generation to its Langfuse prompt version
    input: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage },
    ],
  });
  let response;
  try {
    response = await client.messages.parse({
      model: MODEL,
      max_tokens: 4096,
      system: systemPrompt,
      output_config: { format: zodOutputFormat(schema) },
      messages: [{ role: "user", content: userMessage }],
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    generation?.end({ level: "ERROR", statusMessage: msg });
    trace?.update({ output: { error: msg } });
    if (err instanceof Anthropic.AuthenticationError) {
      throw new HttpError(502, "Anthropic rejected the API key (invalid x-api-key)");
    }
    if (err instanceof Anthropic.APIError) {
      throw new HttpError(502, `Anthropic API error (${err.status}): ${err.message}`);
    }
    throw err;
  }
  if (response.stop_reason === "refusal") {
    generation?.end({ level: "WARNING", statusMessage: "Model declined to process (refusal)" });
    trace?.update({ output: { error: "refusal" } });
    throw new HttpError(422, "The model declined to process this transcript");
  }
  const parsed = response.parsed_output;
  if (!parsed) {
    generation?.end({ level: "ERROR", statusMessage: "Model returned unparseable response" });
    trace?.update({ output: { error: "unparseable response" } });
    throw new HttpError(502, "The model returned an unparseable response");
  }
  generation?.end({
    output: parsed,
    usage: { input: response.usage.input_tokens, output: response.usage.output_tokens, unit: "TOKENS" },
  });
  trace?.update({ output: parsed });
  return parsed;
}

async function callOllama<T>(
  schema: z.ZodType<T>,
  systemPrompt: string,
  userMessage: string,
  name = "llm-call",
  context?: LangfuseContext,
  prompt?: TextPromptClient,
): Promise<T> {
  const baseUrl = (process.env.OLLAMA_BASE_URL ?? "http://localhost:11434").replace(/\/+$/, "");
  const model = process.env.OLLAMA_MODEL;
  if (!model) throw new HttpError(500, "OLLAMA_MODEL is not configured — set it in .env");

  // Context window (num_ctx). Left to Ollama's default unless OLLAMA_NUM_CTX is
  // set — raise it for long transcripts/business-process docs, which otherwise
  // get silently truncated to the model's default context length.
  const numCtxRaw = process.env.OLLAMA_NUM_CTX;
  const numCtx = numCtxRaw ? Number.parseInt(numCtxRaw, 10) : undefined;
  if (numCtxRaw && (!Number.isFinite(numCtx) || (numCtx as number) <= 0)) {
    throw new HttpError(500, `OLLAMA_NUM_CTX must be a positive integer — got "${numCtxRaw}"`);
  }
  const options: Record<string, number> = { temperature: 0, num_predict: -1 };
  if (numCtx !== undefined) options.num_ctx = numCtx;

  const lf = getLangfuse();
  const trace = lf?.trace({ name, input: userMessage, ...context });
  const generation = trace?.generation({
    name,
    model,
    prompt, // links this generation to its Langfuse prompt version
    input: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage },
    ],
  });

  let res: Awaited<ReturnType<typeof undiciFetch>>;
  try {
    res = await undiciFetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      dispatcher: ollamaDispatcher,
      body: JSON.stringify({
        model,
        stream: false,
        think: true,
        format: z.toJSONSchema(schema),
        options,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage },
        ],
      }),
    });
  } catch (fetchErr) {
    const cause = fetchErr instanceof Error && (fetchErr as NodeJS.ErrnoException).cause;
    const causeStr = cause instanceof Error ? ` (cause: ${(cause as NodeJS.ErrnoException).code ?? cause.message})` : "";
    const detail = fetchErr instanceof Error ? `${fetchErr.name}: ${fetchErr.message}${causeStr}` : String(fetchErr);
    const msg = `Could not reach Ollama at ${baseUrl} — ${detail}`;
    generation?.end({ level: "ERROR", statusMessage: msg });
    trace?.update({ output: { error: msg } });
    throw new HttpError(502, msg);
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    const msg = `Ollama HTTP ${res.status}: ${detail.slice(0, 200) || res.statusText}`;
    generation?.end({ level: "ERROR", statusMessage: msg });
    trace?.update({ output: { error: msg } });
    if (res.status === 404) {
      throw new HttpError(502, `Ollama model "${model}" not found — run: ollama pull ${model}`);
    }
    throw new HttpError(502, `Ollama error (${res.status}): ${detail.slice(0, 300) || res.statusText}`);
  }

  const data = (await res.json()) as {
    message?: { content?: string; thinking?: string };
    prompt_eval_count?: number;
    eval_count?: number;
  };
  let content = (data.message?.content ?? "").trim();
  // Strip <think>…</think> blocks that reasoning models inject into content
  content = content.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  // Strip markdown code fences the model may wrap around the JSON
  content = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  // If content is empty, the model may have put everything in the thinking field
  if (!content && data.message?.thinking) {
    content = data.message.thinking.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    content = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  }
  if (!content) {
    const msg = "Ollama returned empty content after thinking strip";
    generation?.end({ level: "ERROR", statusMessage: msg });
    trace?.update({ output: { error: msg } });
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
      generation?.end({
        output: wrappedResult.data,
        usage: { input: data.prompt_eval_count, output: data.eval_count, unit: "TOKENS" },
      });
      trace?.update({ output: wrappedResult.data });
      return wrappedResult.data;
    }
    const msg = `Non-JSON content: ${content.slice(0, 200)}`;
    generation?.end({ level: "ERROR", statusMessage: msg });
    trace?.update({ output: { error: msg } });
    throw new HttpError(502, `Ollama returned non-JSON content: ${content.slice(0, 200)}`);
  }
  const result = (schema as z.ZodType<T>).safeParse(raw);
  if (!result.success) {
    const msg = `Schema mismatch: ${result.error.message.slice(0, 200)}`;
    generation?.end({ level: "ERROR", statusMessage: msg });
    trace?.update({ output: { error: msg } });
    throw new HttpError(502, `Ollama response did not match the expected schema: ${result.error.message.slice(0, 200)}`);
  }
  generation?.end({
    output: result.data,
    usage: { input: data.prompt_eval_count, output: data.eval_count, unit: "TOKENS" },
  });
  trace?.update({ output: result.data });
  return result.data;
}

async function call<T>(schema: z.ZodType<T>, prompt: TextPromptClient, userMessage: string, name = "llm-call", context?: LangfuseContext): Promise<T> {
  const provider = getProvider();
  return provider === "claude"
    ? callClaude(schema, prompt.prompt, userMessage, name, context, prompt)
    : callOllama(schema, prompt.prompt, userMessage, name, context, prompt);
}

// ---------- Public API ----------

export async function extractSummary(transcript: string, attendees: string[], context?: LangfuseContext): Promise<SummaryResult> {
  const system = await getSystemPrompt("extract-summary");
  return call(summarySchema, system, userPrompt(transcript, attendees), "extract-summary", context);
}

export async function extractRequirements(
  transcript: string,
  attendees: string[],
  context?: LangfuseContext,
): Promise<RequirementsResult> {
  const system = await getSystemPrompt("extract-requirements");
  return call(requirementsSchema, system, userPrompt(transcript, attendees), "extract-requirements", context);
}

export async function matchUseCases(
  useCases: MatchUseCase[],
  requirements: MatchRequirement[],
  context?: LangfuseContext,
): Promise<UseCaseMatchResult> {
  const system = await getSystemPrompt("match-usecases");
  return call(
    useCaseMatchSchema,
    system,
    useCaseMatchUserPrompt(useCases, requirements),
    "match-usecases",
    context,
  );
}

export async function matchCapabilities(
  capabilitiesDoc: string,
  requirements: MatchRequirement[],
  context?: LangfuseContext,
): Promise<CapabilityMatchResult> {
  const system = await getSystemPrompt("match-capabilities");
  return call(
    capabilityMatchSchema,
    system,
    capabilityMatchUserPrompt(capabilitiesDoc, requirements),
    "match-capabilities",
    context,
  );
}

export async function extractBusinessProcesses(
  transcript: string,
  existingDoc: string,
  attendees: string[],
  context?: LangfuseContext,
): Promise<string> {
  const system = await getSystemPrompt("extract-business-processes");
  const result = await call(bpSchema, system, bpUserPrompt(transcript, existingDoc, attendees), "extract-business-processes", context);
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
