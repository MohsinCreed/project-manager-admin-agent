import { ResourceManager } from "../../components/ResourceManager.tsx";
import { selectFilter } from "../../components/DataTable.tsx";
import { useResourceList } from "../../hooks/useResource.ts";
import {
  CLASSIFICATION,
  ITEM_TYPE,
  PRIORITY,
  STATUS,
  toOptions,
} from "../../enums.ts";
import { fmtDateTime, truncate } from "../../format.ts";
import { ConfidenceBadge } from "../../badges.tsx";
import type { ColumnSpec, FieldSpec } from "../../types.ts";

const columns: ColumnSpec[] = [
  {
    key: "name",
    label: "Title",
    className: "max-w-[220px]",
    render: (r) =>
      r.name ? (
        <span className="font-medium line-clamp-2 text-sm" title={r.name}>
          {r.name}
        </span>
      ) : (
        <span className="text-muted-foreground text-sm">{truncate(r.rawText, 40)}</span>
      ),
  },
  { key: "type", label: "Type", badge: "type", filter: selectFilter(ITEM_TYPE) },
  {
    key: "classification",
    label: "Classification",
    badge: "classification",
    filter: selectFilter(CLASSIFICATION),
    editable: { type: "select", options: toOptions(CLASSIFICATION) },
  },
  {
    key: "status",
    label: "Status",
    badge: "status",
    editable: { type: "select", options: toOptions(STATUS) },
  },
  {
    key: "priority",
    label: "Priority",
    badge: "priority",
    editable: { type: "select", options: toOptions(PRIORITY) },
  },
  {
    key: "confidence",
    label: "Confidence",
    render: (r) => <ConfidenceBadge value={r.confidence} />,
  },
  {
    key: "matchedUseCase",
    label: "Use case",
    className: "max-w-[180px]",
    render: (r) =>
      r.matchedUseCase ? (
        <span className="line-clamp-2 text-sm" title={r.matchedUseCase}>
          {r.matchedUseCase}
        </span>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    key: "matchedCapability",
    label: "Capability",
    className: "max-w-[180px]",
    render: (r) =>
      r.matchedCapability ? (
        <span className="line-clamp-2 text-sm" title={r.matchedCapability}>
          {r.matchedCapability}
        </span>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  { key: "jiraKey", label: "Jira" },
];

export function RequirementsTab({
  customerId,
  onChanged,
}: {
  customerId: string;
  onChanged?: () => void;
}) {
  const meetings = useResourceList<any>("/meetings", { customerId });
  const useCases = useResourceList<any>("/usecases");

  const meetingOptions = (meetings.data ?? []).map((m: any) => ({
    value: m.id,
    label: fmtDateTime(m.occurredAt),
  }));

  // Same label format the match pipeline writes to Item.matchedUseCase
  // (server: formatUseCaseLabel) so manual picks stay consistent with AI matches.
  const useCaseOptions = (useCases.data ?? []).map((u: any) => {
    const label = u.useCaseNumber ? `${u.useCaseNumber} - ${u.name}` : u.name;
    return { value: label, label };
  });

  const fields: FieldSpec[] = [
    { name: "name", label: "Title", type: "text", placeholder: "Concise requirement title" },
    { name: "type", label: "Type", type: "select", options: toOptions(ITEM_TYPE), required: true },
    {
      name: "classification",
      label: "Classification",
      type: "select",
      options: toOptions(CLASSIFICATION),
      required: true,
    },
    { name: "status", label: "Status", type: "select", options: toOptions(STATUS), required: true },
    { name: "priority", label: "Priority", type: "select", options: toOptions(PRIORITY), required: true },
    { name: "confidence", label: "Confidence", type: "display", hint: "Set automatically by AI extraction." },
    { name: "jiraKey", label: "Jira key", type: "text" },
    { name: "rawText", label: "Source text", type: "textarea", required: true, placeholder: "Exact excerpt from transcript where this was discussed" },
    { name: "interpretedText", label: "Interpreted text", type: "textarea", placeholder: "Plain-English summary of what the customer wants" },
    { name: "matchedUseCase", label: "Matched use case", type: "select", options: useCaseOptions },
    { name: "matchedCapability", label: "Matched capability", type: "text", placeholder: "e.g. Permit Check" },
    { name: "meetingId", label: "From meeting", type: "select", options: meetingOptions },
  ];

  return (
    <ResourceManager
      title="Requirements"
      apiPath="/items"
      columns={columns}
      fields={fields}
      scope={{ customerId }}
      onChanged={onChanged}
      newLabel="New requirement"
      noun="Requirement"
    />
  );
}
