import { useEffect, useState } from "react";
import { ResourceManager } from "../../components/ResourceManager.tsx";
import { api } from "../../api.ts";
import { fmtDate, truncate } from "../../format.ts";
import type { ColumnSpec, FieldSpec, Option } from "../../types.ts";

const columns: ColumnSpec[] = [
  { key: "description", label: "Description", render: (r) => truncate(r.description, 80) },
  { key: "status", label: "Status" },
  { key: "due", label: "Due", render: (r) => fmtDate(r.due) },
  { key: "owner", label: "Owner" },
];

export function TodosTab({ customerId, onChanged }: { customerId: string; onChanged?: () => void }) {
  const [itemOptions, setItemOptions] = useState<Option[]>([]);

  useEffect(() => {
    api
      .list("/items", { customerId })
      .then((items) =>
        setItemOptions(items.map((i: any) => ({ value: i.id, label: truncate(i.rawText, 40) }))),
      )
      .catch(() => setItemOptions([]));
  }, [customerId]);

  const fields: FieldSpec[] = [
    { name: "description", label: "Description", type: "textarea", required: true },
    { name: "status", label: "Status", type: "text", required: true },
    { name: "due", label: "Due", type: "date" },
    { name: "owner", label: "Owner", type: "text", required: true },
    { name: "itemId", label: "Linked requirement (item)", type: "select", options: itemOptions },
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
    />
  );
}
