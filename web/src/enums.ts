// Static mirrors of the Postgres enums in prisma/schema.prisma, plus the
// canonical value sets the UI uses for the free-text fields (status / priority
// / severity). The backend stores those as free text, so legacy rows may hold
// values outside these lists — they still render (neutral badge) and remain
// editable; these lists just drive the selects and the consistent badge colors.
import type { Option } from "./types.ts";

// --- Real DB enums (frozen in the schema) ---
export const FEATURE_STATUS = ["live", "roadmap", "in_development", "cancelled"] as const;
export const ITEM_TYPE = ["feedback", "custom_req", "change_req"] as const;
export const CLASSIFICATION = ["standard", "config", "custom", "roadmap", "out_of_scope"] as const;
export const ARTIFACT_TYPE = ["prd", "spec", "mmd"] as const;
export const CUSTOMER_STATUS = ["discovery", "prospect", "demoed", "piloting", "live", "on_hold", "na"] as const;

// --- Canonical sets for free-text fields (UI convention) ---
export const STATUS = ["open", "in_progress", "blocked", "done"] as const;
export const PRIORITY = ["low", "medium", "high"] as const;
export const SEVERITY = ["low", "medium", "high", "critical"] as const;

// Human-friendly labels for the snake_case enum values.
const LABELS: Record<string, string> = {
  custom_req: "Custom request",
  change_req: "Change request",
  out_of_scope: "Out of scope",
  in_progress: "In progress",
  in_development: "In development",
  on_hold: "On hold",
  discovery: "Discovery Call",
  na: "NA",
  prd: "PRD",
  spec: "Spec",
  mmd: "Mermaid",
};

/** Title-case a raw enum value, honoring the explicit overrides above. */
export function humanize(value: string): string {
  if (LABELS[value]) return LABELS[value];
  return value
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export const toOptions = (values: readonly string[]): Option[] =>
  values.map((v) => ({ value: v, label: humanize(v) }));
