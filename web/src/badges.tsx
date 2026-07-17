// Single source of truth for the colored badges shown across the app
// (classification, item type, status, priority, severity, feature status,
// agent). Map a (kind, value) pair to a semantic tone; unknown values fall
// back to a neutral gray badge. Tones reference the --badge-* CSS variables
// defined in index.css.
import { cn } from "@/lib/utils";
import { humanize } from "./enums.ts";
import type { BadgeKind } from "./types.ts";

type Tone = "gray" | "blue" | "green" | "amber" | "red" | "purple" | "teal";

export type { BadgeKind };

const MAPS: Record<BadgeKind, Record<string, Tone>> = {
  classification: {
    standard: "gray",
    config: "blue",
    custom: "purple",
    roadmap: "teal",
    out_of_scope: "red",
  },
  type: {
    feedback: "blue",
    custom_req: "purple",
    change_req: "amber",
  },
  status: {
    open: "blue",
    in_progress: "amber",
    blocked: "red",
    done: "green",
  },
  priority: {
    low: "gray",
    medium: "blue",
    high: "amber",
    urgent: "red",
  },
  severity: {
    low: "gray",
    medium: "blue",
    high: "amber",
    critical: "red",
  },
  featureStatus: {
    live: "green",
    roadmap: "gray",
    in_development: "blue",
    cancelled: "red",
  },
  customerStatus: {
    discovery: "blue",
    prospect: "gray",
    demoed: "blue",
    piloting: "amber",
    live: "green",
    on_hold: "red",
    na: "gray",
  },
};

const TONE_CLASS: Record<Tone, string> = {
  gray: "bg-[var(--badge-gray)] text-[var(--badge-gray-fg)]",
  blue: "bg-[var(--badge-blue)] text-[var(--badge-blue-fg)]",
  green: "bg-[var(--badge-green)] text-[var(--badge-green-fg)]",
  amber: "bg-[var(--badge-amber)] text-[var(--badge-amber-fg)]",
  red: "bg-[var(--badge-red)] text-[var(--badge-red-fg)]",
  purple: "bg-[var(--badge-purple)] text-[var(--badge-purple-fg)]",
  teal: "bg-[var(--badge-teal)] text-[var(--badge-teal-fg)]",
};

export function toneFor(kind: BadgeKind, value: string | null | undefined): Tone {
  if (!value) return "gray";
  return MAPS[kind]?.[value] ?? "gray";
}

// Shared pill styling for all colored badges.
const PILL =
  "inline-flex w-fit shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap";

export function FieldBadge({
  kind,
  value,
  className,
}: {
  kind: BadgeKind;
  value: string | null | undefined;
  className?: string;
}) {
  if (value === null || value === undefined || value === "") {
    return <span className="text-muted-foreground">—</span>;
  }
  const tone = toneFor(kind, value);
  return (
    <span className={cn(PILL, TONE_CLASS[tone], className)}>
      {humanize(value)}
    </span>
  );
}

// Numeric confidence score (0.0–1.0) as a colored pill. Unlike FieldBadge, the
// tone is chosen by range, not exact-value lookup: <0.5 red, <0.8 amber, else
// green. A null/undefined score renders a neutral grey "unscored" pill.
export function ConfidenceBadge({
  value,
  className,
}: {
  value: number | null | undefined;
  className?: string;
}) {
  if (value === null || value === undefined) {
    return (
      <span className={cn(PILL, TONE_CLASS.gray, className)}>unscored</span>
    );
  }
  const tone: Tone = value < 0.5 ? "red" : value < 0.8 ? "amber" : "green";
  return (
    <span className={cn(PILL, TONE_CLASS[tone], className)}>
      {value.toFixed(2)}
    </span>
  );
}
