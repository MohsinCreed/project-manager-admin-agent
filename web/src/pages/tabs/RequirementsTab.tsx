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
    key: "linkedCapability",
    label: "Capability",
    accessor: (r) => r.linkedCapability?.name ?? "",
    render: (r) => r.linkedCapability?.name ?? "",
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
  const caps = useResourceList<any>("/capabilities");
  const meetings = useResourceList<any>("/meetings", { customerId });

  const capOptions = (caps.data ?? []).map((c: any) => ({
    value: c.id,
    label: c.name,
  }));
  const meetingOptions = (meetings.data ?? []).map((m: any) => ({
    value: m.id,
    label: fmtDateTime(m.occurredAt),
  }));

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
    {
      name: "linkedCapabilityId",
      label: "Linked capability",
      type: "combobox",
      options: capOptions,
      placeholder: "Search capabilities…",
    },
    { name: "jiraKey", label: "Jira key", type: "text" },
    { name: "rawText", label: "Source text", type: "textarea", required: true, placeholder: "Exact excerpt from transcript where this was discussed" },
    { name: "interpretedText", label: "Interpreted text", type: "textarea", placeholder: "Plain-English summary of what the customer wants" },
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
