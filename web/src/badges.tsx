// Single source of truth for the colored badges shown across the app
// (classification, item type, status, priority, severity, capability status,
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
    interest: "teal",
    misc: "gray",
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
  capabilityStatus: {
    live: "green",
    beta: "amber",
    roadmap: "gray",
  },
  customerStatus: {
    prospect: "gray",
    demoed: "blue",
    piloting: "amber",
    live: "green",
    on_hold: "red",
  },
  agent: {
    helpdesk: "blue",
    admin: "purple",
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
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        TONE_CLASS[tone],
        className,
      )}
    >
      {humanize(value)}
    </span>
  );
}
