import { ResourceManager } from "../../components/ResourceManager.tsx";
import { truncate } from "../../format.ts";
import type { ColumnSpec, FieldSpec } from "../../types.ts";

const columns: ColumnSpec[] = [
  { key: "description", label: "Description", render: (r) => truncate(r.description, 80) },
  { key: "severity", label: "Severity" },
  { key: "status", label: "Status" },
];

const fields: FieldSpec[] = [
  { name: "description", label: "Description", type: "textarea", required: true },
  { name: "severity", label: "Severity", type: "text", required: true },
  { name: "status", label: "Status", type: "text", required: true },
  { name: "meta", label: "Meta (JSON)", type: "json", placeholder: '{ "key": "value" }' },
];

export function BottlenecksTab({ customerId, onChanged }: { customerId: string; onChanged?: () => void }) {
  return (
    <ResourceManager
      title="Bottlenecks"
      apiPath="/bottlenecks"
      columns={columns}
      fields={fields}
      scope={{ customerId }}
      onChanged={onChanged}
      newLabel="New bottleneck"
    />
  );
}
