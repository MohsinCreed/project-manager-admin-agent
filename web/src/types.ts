import type { ReactNode } from "react";
import { z } from "zod";

export type FieldType =
  | "text"
  | "textarea"
  | "select"
  | "combobox"
  | "date"
  | "datetime"
  | "json"
  | "list"
  | "file"
  | "display";

export interface Option {
  value: string;
  label: string;
}

/** Kinds of colored badge — maps to the value→tone tables in badges.tsx. */
export type BadgeKind =
  | "classification"
  | "type"
  | "status"
  | "priority"
  | "severity"
  | "featureStatus"
  | "customerStatus";

export interface OptionGroup {
  heading: string;
  options: Option[];
}

export interface FieldSpec {
  name: string;
  label: string;
  type: FieldType;
  options?: Option[]; // for select / combobox (flat)
  groups?: OptionGroup[]; // for combobox with grouped options (heading → nested options)
  required?: boolean;
  placeholder?: string;
  /** Optional helper text shown under the field. */
  hint?: string;
}

/** Inline-edit config for a table cell. */
export interface EditableSpec {
  type: "text" | "select";
  options?: Option[]; // for select editors
  /** Payload field to PATCH; defaults to the column key. */
  field?: string;
}

export interface ColumnSpec {
  key: string;
  label: string;
  /** Custom cell display. */
  render?: (row: any) => ReactNode;
  /** Value used for sorting/filtering; defaults to row[key]. */
  accessor?: (row: any) => unknown;
  /** Render the value as a colored badge of this kind. */
  badge?: BadgeKind;
  /** Enable column sorting. */
  sortable?: boolean;
  /** Per-column filter UI: free text or a select of options. */
  filter?: "text" | { select: Option[] };
  /** Enable inline editing for this cell. */
  editable?: EditableSpec;
  /** Extra class names for the cell. */
  className?: string;
}

/**
 * Build a Zod schema from a field spec list for use with react-hook-form's
 * zodResolver. Form values are strings (the API coerces them back to
 * Date/array/JSON server-side), so every field is a string; required fields
 * must be non-empty, and `json` fields must parse.
 */
export function buildZodSchema(fields: FieldSpec[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of fields) {
    // Display fields are read-only and never registered/submitted.
    if (f.type === "display") continue;
    let s = z.string();
    if (f.required) {
      s = s.trim().min(1, { message: `${f.label} is required` });
    }
    if (f.type === "json") {
      s = s.refine(
        (v) => {
          if (!v || v.trim() === "") return true;
          try {
            JSON.parse(v);
            return true;
          } catch {
            return false;
          }
        },
        { message: "Must be valid JSON" },
      ) as unknown as z.ZodString;
    }
    shape[f.name] = f.required ? s : s.optional().or(z.literal(""));
  }
  return z.object(shape);
}
