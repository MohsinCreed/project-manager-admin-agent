import { useState } from "react";
import { api } from "../../api.ts";
import { ResourceForm } from "../../components/ResourceForm.tsx";
import type { FieldSpec } from "../../types.ts";

const fields: FieldSpec[] = [
  { name: "name", label: "Name", type: "text", required: true },
  { name: "tier", label: "Tier", type: "text", required: true },
  { name: "pilotStage", label: "Pilot stage", type: "text", required: true },
  { name: "owner", label: "Owner", type: "text", required: true },
  { name: "contractStatus", label: "Contract status", type: "text", required: true },
  { name: "notes", label: "Notes", type: "textarea" },
];

const COUNTS: { key: string; label: string }[] = [
  { key: "meetings", label: "Meetings" },
  { key: "items", label: "Requirements" },
  { key: "todos", label: "To-dos" },
  { key: "bottlenecks", label: "Bottlenecks" },
  { key: "artifacts", label: "Artifacts" },
];

export function OverviewTab({ customer, reload }: { customer: any; reload: () => void }) {
  const [editing, setEditing] = useState(false);
  const counts = customer._count ?? {};

  const save = async (values: Record<string, string>) => {
    await api.update("/customers", customer.id, values);
    setEditing(false);
    reload();
  };

  return (
    <section className="overview">
      <div className="resource-head">
        <h2>Overview</h2>
        <button onClick={() => setEditing(true)}>Edit customer</button>
      </div>

      <dl className="detail-grid">
        {fields.map((f) => (
          <div key={f.name}>
            <dt>{f.label}</dt>
            <dd>{customer[f.name] || <span className="muted">—</span>}</dd>
          </div>
        ))}
      </dl>

      <div className="count-cards">
        {COUNTS.map((c) => (
          <div className="count-card" key={c.key}>
            <span className="count">{counts[c.key] ?? 0}</span>
            <span className="count-label">{c.label}</span>
          </div>
        ))}
      </div>

      {editing ? (
        <ResourceForm
          title="Edit Customer"
          fields={fields}
          initial={customer}
          onCancel={() => setEditing(false)}
          onSubmit={save}
        />
      ) : null}
    </section>
  );
}
