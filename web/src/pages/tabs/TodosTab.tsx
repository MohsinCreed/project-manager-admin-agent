import { ResourceManager } from "../../components/ResourceManager.tsx";
import { useResourceList } from "../../hooks/useResource.ts";
import { STATUS, toOptions } from "../../enums.ts";
import { fmtDate, truncate } from "../../format.ts";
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
    key: "status",
    label: "Status",
    badge: "status",
    editable: { type: "select", options: toOptions(STATUS) },
  },
  { key: "due", label: "Due", sortable: true, accessor: (r) => r.due ?? "", render: (r) => fmtDate(r.due) },
  { key: "owner", label: "Owner", sortable: true },
];

export function TodosTab({
  customerId,
  onChanged,
}: {
  customerId: string;
  onChanged?: () => void;
}) {
  const items = useResourceList<any>("/items", { customerId });
  const itemOptions = (items.data ?? []).map((i: any) => ({
    value: i.id,
    label: truncate(i.rawText, 40),
  }));

  const fields: FieldSpec[] = [
    { name: "description", label: "Description", type: "textarea", required: true },
    { name: "status", label: "Status", type: "select", options: toOptions(STATUS), required: true },
    { name: "due", label: "Due", type: "date" },
    { name: "owner", label: "Owner", type: "text", required: true },
    {
      name: "itemId",
      label: "Linked requirement",
      type: "combobox",
      options: itemOptions,
      placeholder: "Search requirements…",
    },
  ];

  return (
    <ResourceManager
      title="To-dos"
      apiPath="/todos"
      columns={columns}
      fields={fields}
      scope={{ customerId }}
      onChanged={onChanged}
      newLabel="New to-do"
      noun="To-do"
    />
  );
}
