import { ResourceManager } from "../components/ResourceManager.tsx";
import { CUSTOMER_STATUS, toOptions } from "../enums.ts";
import type { ColumnSpec, FieldSpec } from "../types.ts";

const columns: ColumnSpec[] = [
  { key: "name", label: "Name", sortable: true, filter: "text" },
  { key: "status", label: "Status", badge: "customerStatus", sortable: true },
];

const fields: FieldSpec[] = [
  { name: "name", label: "Name", type: "text", required: true },
  {
    name: "status",
    label: "Status",
    type: "select",
    options: toOptions(CUSTOMER_STATUS),
    required: true,
  },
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
