import { ResourceManager } from "../../components/ResourceManager.tsx";
import { selectFilter } from "../../components/DataTable.tsx";
import { SEVERITY, STATUS, toOptions } from "../../enums.ts";
import type { ColumnSpec, FieldSpec } from "../../types.ts";

const columns: ColumnSpec[] = [
  {
    key: "description",
    label: "Description",
    className: "max-w-[320px]",
    render: (r) =>
      r.description ? (
        <span className="line-clamp-2 text-sm" title={r.description}>
          {r.description}
        </span>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    key: "severity",
    label: "Severity",
    badge: "severity",
    filter: selectFilter(SEVERITY),
    editable: { type: "select", options: toOptions(SEVERITY) },
  },
  {
    key: "status",
    label: "Status",
    badge: "status",
    editable: { type: "select", options: toOptions(STATUS) },
  },
];

const fields: FieldSpec[] = [
  { name: "description", label: "Description", type: "textarea", required: true },
  { name: "severity", label: "Severity", type: "select", options: toOptions(SEVERITY), required: true },
  { name: "status", label: "Status", type: "select", options: toOptions(STATUS), required: true },
  { name: "meta", label: "Meta (JSON)", type: "json", placeholder: '{ "key": "value" }' },
];

export function BottlenecksTab({
  customerId,
  onChanged,
}: {
  customerId: string;
  onChanged?: () => void;
}) {
  return (
    <ResourceManager
      title="Bottlenecks"
      apiPath="/bottlenecks"
      columns={columns}
      fields={fields}
      scope={{ customerId }}
      onChanged={onChanged}
      newLabel="New bottleneck"
      noun="Bottleneck"
    />
  );
}
