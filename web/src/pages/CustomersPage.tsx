import { ResourceManager } from "../components/ResourceManager.tsx";
import type { ColumnSpec, FieldSpec } from "../types.ts";

const columns: ColumnSpec[] = [
  { key: "name", label: "Name", sortable: true, filter: "text" },
  { key: "tier", label: "Tier", sortable: true },
  { key: "pilotStage", label: "Pilot stage", sortable: true },
  { key: "owner", label: "Owner", sortable: true },
  { key: "contractStatus", label: "Contract", sortable: true },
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
    <div className="space-y-1">
      <ResourceManager
        title="Customers"
        apiPath="/customers"
        columns={columns}
        fields={fields}
        linkTo={(row) => `/customers/${row.id}`}
        newLabel="New customer"
        noun="Customer"
        description="Select a customer to view meetings, requirements, to-dos, and more."
      />
    </div>
  );
}
