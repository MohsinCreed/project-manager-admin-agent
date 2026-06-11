import { ResourceManager } from "../../components/ResourceManager.tsx";
import { fmtDateTime, truncate } from "../../format.ts";
import type { ColumnSpec, FieldSpec } from "../../types.ts";

const columns: ColumnSpec[] = [
  {
    key: "occurredAt",
    label: "Occurred at",
    sortable: true,
    accessor: (r) => r.occurredAt ?? "",
    render: (r) => fmtDateTime(r.occurredAt),
  },
  { key: "attendees", label: "Attendees", render: (r) => (r.attendees ?? []).join(", ") },
  { key: "summary", label: "Summary", render: (r) => truncate(r.summary, 80) },
  { key: "transcriptPath", label: "Transcript" },
];

const fields: FieldSpec[] = [
  { name: "occurredAt", label: "Occurred at", type: "datetime", required: true },
  {
    name: "attendees",
    label: "Attendees",
    type: "list",
    placeholder: "Alice, Bob",
    hint: "Comma or newline separated.",
  },
  { name: "transcriptPath", label: "Transcript path", type: "text" },
  { name: "summary", label: "Summary", type: "textarea" },
];

export function MeetingsTab({
  customerId,
  onChanged,
}: {
  customerId: string;
  onChanged?: () => void;
}) {
  return (
    <ResourceManager
      title="Meetings"
      apiPath="/meetings"
      columns={columns}
      fields={fields}
      scope={{ customerId }}
      onChanged={onChanged}
      newLabel="New meeting"
      noun="Meeting"
    />
  );
}
