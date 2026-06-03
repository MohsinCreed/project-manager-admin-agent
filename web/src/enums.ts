// Static mirrors of the Postgres enums in prisma/schema.prisma.
// The schema is frozen this phase, so hardcoded option lists are safe.
import type { Option } from "./types.ts";

export const AGENT = ["helpdesk", "admin"] as const;
export const CAPABILITY_STATUS = ["live", "beta", "roadmap"] as const;
export const ITEM_TYPE = ["feedback", "custom_req", "interest", "misc"] as const;
export const CLASSIFICATION = ["standard", "config", "custom", "roadmap", "out_of_scope"] as const;
export const ARTIFACT_TYPE = ["prd", "spec", "mmd"] as const;

export const toOptions = (values: readonly string[]): Option[] =>
  values.map((v) => ({ value: v, label: v }));
