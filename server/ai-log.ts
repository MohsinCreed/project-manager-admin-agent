import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface AiLogEntry {
  timestamp: string;
  meetingId: string;
  step: "summary" | "requirements" | "match-usecases" | "match-capabilities" | "business-processes";
  provider: string;
  model: string;
  success: boolean;
  durationMs: number;
  error?: string;
  itemCount?: number;
}

const LOG_DIR = "logs";
const LOG_FILE = join(LOG_DIR, "ai-processing.jsonl");

export function appendLog(entry: AiLogEntry): void {
  try {
    if (!existsSync(LOG_DIR)) mkdirSync(LOG_DIR, { recursive: true });
    appendFileSync(LOG_FILE, JSON.stringify(entry) + "\n", "utf8");
  } catch {
    // Never let a log failure break the API response.
  }
}

export function readRecentLogs(limit: number): AiLogEntry[] {
  try {
    if (!existsSync(LOG_FILE)) return [];
    const lines = readFileSync(LOG_FILE, "utf8").split("\n").filter(Boolean);
    const entries: AiLogEntry[] = [];
    for (const line of lines) {
      try {
        entries.push(JSON.parse(line) as AiLogEntry);
      } catch {
        // Skip malformed lines.
      }
    }
    return entries.slice(-limit).reverse();
  } catch {
    return [];
  }
}
