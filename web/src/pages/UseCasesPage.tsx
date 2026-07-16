import { ResourceManager } from "../components/ResourceManager.tsx";
import { selectFilter } from "../components/DataTable.tsx";
import { FEATURE_STATUS, toOptions } from "../enums.ts";
import { truncate } from "../format.ts";
import type { ColumnSpec, FieldSpec } from "../types.ts";

const columns: ColumnSpec[] = [
  { key: "name", label: "Name", sortable: true, filter: "text" },
  { key: "useCaseNumber", label: "Number", sortable: true, filter: "text" },
  {
    key: "status",
    label: "Status",
    badge: "featureStatus",
    filter: selectFilter(FEATURE_STATUS),
    editable: { type: "select", options: toOptions(FEATURE_STATUS) },
  },
  {
    key: "summary",
    label: "Summary",
    render: (r) => truncate(r.summary, 80),
  },
];

const fields: FieldSpec[] = [
  { name: "useCaseNumber", label: "Number", type: "text" },
  { name: "name", label: "Name", type: "text", required: true },
  {
    name: "status",
    label: "Status",
    type: "select",
    options: toOptions(FEATURE_STATUS),
    required: true,
  },
  { name: "summary", label: "Summary", type: "textarea" },
  {
    name: "capabilitiesDoc",
    label: "Capabilities (markdown)",
    type: "textarea",
    placeholder: "Write or paste the capabilities document in markdown",
  },
];

export function UseCasesPage() {
  return (
    <ResourceManager
      title="Use Cases"
      apiPath="/usecases"
      columns={columns}
      fields={fields}
      linkTo={(row) => `/use-cases/${row.id}`}
      newLabel="New use case"
      noun="Use Case"
      description="MVP use cases demonstrated to customers, each with a summary and a markdown capabilities document."
    />
  );
}
