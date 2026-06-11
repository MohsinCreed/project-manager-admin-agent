import { ResourceManager } from "../components/ResourceManager.tsx";
import { selectFilter } from "../components/DataTable.tsx";
import { AGENT, CAPABILITY_STATUS, toOptions } from "../enums.ts";
import { truncate } from "../format.ts";
import type { ColumnSpec, FieldSpec } from "../types.ts";

const columns: ColumnSpec[] = [
  { key: "name", label: "Name", sortable: true, filter: "text" },
  { key: "agent", label: "Agent", badge: "agent", filter: selectFilter(AGENT) },
  {
    key: "status",
    label: "Status",
    badge: "capabilityStatus",
    filter: selectFilter(CAPABILITY_STATUS),
    editable: { type: "select", options: toOptions(CAPABILITY_STATUS) },
  },
  {
    key: "description",
    label: "Description",
    render: (r) => truncate(r.description, 80),
  },
];

const fields: FieldSpec[] = [
  { name: "name", label: "Name", type: "text", required: true },
  { name: "agent", label: "Agent", type: "select", options: toOptions(AGENT), required: true },
  {
    name: "status",
    label: "Status",
    type: "select",
    options: toOptions(CAPABILITY_STATUS),
    required: true,
  },
  { name: "description", label: "Description", type: "textarea", required: true },
];

export function CapabilitiesPage() {
  return (
    <ResourceManager
      title="Capabilities"
      apiPath="/capabilities"
      columns={columns}
      fields={fields}
      newLabel="New capability"
      noun="Capability"
      description="Product capabilities that customer requirements can be linked to."
    />
  );
}
