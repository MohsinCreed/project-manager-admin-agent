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

/** Steps that have at least one successful run for a meeting. Reads the whole
 *  log file (not the capped viewer window) so the result is exact, and is used
 *  to derive a persisted, transcript-specific "done" state in the UI. */
export function completedStepsForMeeting(meetingId: string): AiLogEntry["step"][] {
  try {
    if (!existsSync(LOG_FILE)) return [];
    const lines = readFileSync(LOG_FILE, "utf8").split("\n").filter(Boolean);
    const done = new Set<AiLogEntry["step"]>();
    for (const line of lines) {
      try {
        const e = JSON.parse(line) as AiLogEntry;
        if (e.meetingId === meetingId && e.success) done.add(e.step);
      } catch {
        // Skip malformed lines.
      }
    }
    return [...done];
  } catch {
    return [];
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
