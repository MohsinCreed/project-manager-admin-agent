import { useEffect, useState } from "react";
import { ResourceManager } from "../../components/ResourceManager.tsx";
import { api } from "../../api.ts";
import { CLASSIFICATION, ITEM_TYPE, toOptions } from "../../enums.ts";
import { fmtDateTime, truncate } from "../../format.ts";
import type { ColumnSpec, FieldSpec, FilterSpec, Option } from "../../types.ts";

const columns: ColumnSpec[] = [
  { key: "type", label: "Type" },
  { key: "classification", label: "Classification" },
  { key: "status", label: "Status" },
  { key: "priority", label: "Priority" },
  { key: "linkedCapability", label: "Capability", render: (r) => r.linkedCapability?.name ?? "" },
  { key: "jiraKey", label: "Jira" },
  { key: "rawText", label: "Raw text", render: (r) => truncate(r.rawText, 60) },
];

const filters: FilterSpec[] = [
  { name: "type", label: "Type", options: toOptions(ITEM_TYPE) },
  { name: "classification", label: "Classification", options: toOptions(CLASSIFICATION) },
];

export function RequirementsTab({ customerId, onChanged }: { customerId: string; onChanged?: () => void }) {
  const [capOptions, setCapOptions] = useState<Option[]>([]);
  const [meetingOptions, setMeetingOptions] = useState<Option[]>([]);

  useEffect(() => {
    api
      .list("/capabilities")
      .then((caps) => setCapOptions(caps.map((c: any) => ({ value: c.id, label: c.name }))))
      .catch(() => setCapOptions([]));
    api
      .list("/meetings", { customerId })
      .then((ms) =>
        setMeetingOptions(
          ms.map((m: any) => ({ value: m.id, label: fmtDateTime(m.occurredAt) })),
        ),
      )
      .catch(() => setMeetingOptions([]));
  }, [customerId]);

  const fields: FieldSpec[] = [
    { name: "type", label: "Type", type: "select", options: toOptions(ITEM_TYPE), required: true },
    {
      name: "classification",
      label: "Classification",
      type: "select",
      options: toOptions(CLASSIFICATION),
      required: true,
    },
    { name: "status", label: "Status", type: "text", required: true },
    { name: "priority", label: "Priority", type: "text", required: true },
    { name: "linkedCapabilityId", label: "Linked capability", type: "select", options: capOptions },
    { name: "jiraKey", label: "Jira key", type: "text" },
    { name: "rawText", label: "Raw text", type: "textarea", required: true },
    { name: "interpretedText", label: "Interpreted text", type: "textarea" },
    { name: "meetingId", label: "From meeting", type: "select", options: meetingOptions },
    { name: "meta", label: "Meta (JSON)", type: "json", placeholder: '{ "key": "value" }' },
  ];

  return (
    <ResourceManager
      title="Requirements"
      apiPath="/items"
      columns={columns}
      fields={fields}
      filters={filters}
      scope={{ customerId }}
      onChanged={onChanged}
      newLabel="New requirement"
    />
  );
}
