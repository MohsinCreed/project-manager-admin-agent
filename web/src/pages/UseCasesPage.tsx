import { ResourceManager } from "../components/ResourceManager.tsx";
import { selectFilter } from "../components/DataTable.tsx";
import { FEATURE_STATUS, toOptions } from "../enums.ts";
import { truncate } from "../format.ts";
import type { ColumnSpec, FieldSpec } from "../types.ts";

const columns: ColumnSpec[] = [
  { key: "name", label: "Name", sortable: true, filter: "text" },
  {
    key: "status",
    label: "Status",
    badge: "featureStatus",
    filter: selectFilter(FEATURE_STATUS),
    editable: { type: "select", options: toOptions(FEATURE_STATUS) },
  },
  {
    key: "description",
    label: "Description",
    render: (r) => truncate(r.description, 80),
  },
];

const fields: FieldSpec[] = [
  { name: "name", label: "Name", type: "text", required: true },
  {
    name: "status",
    label: "Status",
    type: "select",
    options: toOptions(FEATURE_STATUS),
    required: true,
  },
  { name: "description", label: "Description", type: "textarea" },
];

export function UseCasesPage() {
  return (
    <ResourceManager
      title="Use Cases"
      apiPath="/usecases"
      columns={columns}
      fields={fields}
      newLabel="New use case"
      noun="Use Case"
      description="MVP use cases demonstrated to customers. Each use case is served by one or more capabilities."
    />
  );
}
