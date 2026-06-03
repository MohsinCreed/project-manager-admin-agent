import { ResourceManager } from "../components/ResourceManager.tsx";
import type { ColumnSpec, FieldSpec } from "../types.ts";

const columns: ColumnSpec[] = [
  { key: "name", label: "Name" },
  { key: "tier", label: "Tier" },
  { key: "pilotStage", label: "Pilot stage" },
  { key: "owner", label: "Owner" },
  { key: "contractStatus", label: "Contract" },
];

const fields: FieldSpec[] = [
  { name: "name", label: "Name", type: "text", required: true },
  { name: "tier", label: "Tier", type: "text", required: true },
  { name: "pilotStage", label: "Pilot stage", type: "text", required: true },
  { name: "owner", label: "Owner", type: "text", required: true },
  { name: "contractStatus", label: "Contract status", type: "text", required: true },
  { name: "notes", label: "Notes", type: "textarea" },
];

export function CustomersPage() {
  return (
    <ResourceManager
      title="Customers"
      apiPath="/customers"
      columns={columns}
      fields={fields}
      linkTo={(row) => `/customers/${row.id}`}
      newLabel="New customer"
    />
  );
}
