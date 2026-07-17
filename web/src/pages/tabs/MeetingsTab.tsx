import { ResourceManager } from "../../components/ResourceManager.tsx";
import { TranscriptActionsPanel } from "../../components/TranscriptActionsPanel.tsx";
import { fmtDateTime } from "../../format.ts";
import type { ColumnSpec, FieldSpec } from "../../types.ts";

const columns: ColumnSpec[] = [
  {
    key: "occurredAt",
    label: "Occurred at",
    sortable: true,
    accessor: (r) => r.occurredAt ?? "",
    render: (r) => fmtDateTime(r.occurredAt),
  },
  {
    key: "attendees",
    label: "Attendees",
    className: "max-w-[180px]",
    render: (r) => {
      const text = (r.attendees ?? []).join(", ");
      return text ? (
        <span className="block truncate" title={text}>
          {text}
        </span>
      ) : (
        <span className="text-muted-foreground">—</span>
      );
    },
  },
  {
    key: "summary",
    label: "Summary",
    className: "max-w-[320px]",
    render: (r) =>
      r.summary ? (
        <span className="line-clamp-2 text-sm" title={r.summary}>
          {r.summary}
        </span>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    key: "transcriptPath",
    label: "Transcript",
    render: (r) =>
      r.transcriptPath ? (
        <a
          href={`/api/uploads/transcript/download?path=${encodeURIComponent(r.transcriptPath)}`}
          target="_blank"
          rel="noreferrer"
          className="text-foreground underline-offset-4 hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {transcriptName(r.transcriptPath)}
        </a>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
];

/** Friendly filename from a stored transcript path. */
function transcriptName(pathValue: string): string {
  const base = pathValue.split(/[\\/]/).pop() ?? pathValue;
  return base.replace(/^\d+_/, "");
}

const fields: FieldSpec[] = [
  { name: "occurredAt", label: "Occurred at", type: "datetime", required: true },
  {
    name: "attendees",
    label: "Attendees",
    type: "list",
    placeholder: "Alice, Bob",
    hint: "Comma or newline separated.",
  },
  { name: "transcriptPath", label: "Transcript", type: "file" },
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
      fieldSlots={{
        transcriptPath: (ctx) => (
          <TranscriptActionsPanel
            meetingId={ctx.recordId}
            customerId={customerId}
            transcriptPath={ctx.getValue("transcriptPath")}
            summary={ctx.getValue("summary")}
            onSummaryProcessed={(summary) => ctx.setValue("summary", summary)}
          />
        ),
      }}
    />
  );
}
