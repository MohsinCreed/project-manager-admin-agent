import { ResourceManager } from "../../components/ResourceManager.tsx";
import { ARTIFACT_TYPE, humanize, toOptions } from "../../enums.ts";
import type { ColumnSpec, FieldSpec } from "../../types.ts";

const columns: ColumnSpec[] = [
  { key: "type", label: "Type", sortable: true, render: (r) => humanize(r.type) },
  {
    key: "path",
    label: "Path",
    filter: "text",
    className: "max-w-[280px]",
    render: (r) =>
      r.path ? (
        <span className="block truncate font-mono text-xs" title={r.path}>
          {r.path}
        </span>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  { key: "version", label: "Version", sortable: true },
];

const fields: FieldSpec[] = [
  { name: "type", label: "Type", type: "select", options: toOptions(ARTIFACT_TYPE), required: true },
  { name: "path", label: "Path", type: "text", required: true },
  { name: "version", label: "Version", type: "text", required: true },
];

export function ArtifactsTab({
  customerId,
  onChanged,
}: {
  customerId: string;
  onChanged?: () => void;
}) {
  return (
    <ResourceManager
      title="Artifacts"
      apiPath="/artifacts"
      columns={columns}
      fields={fields}
      scope={{ customerId }}
      onChanged={onChanged}
      newLabel="New artifact"
      noun="Artifact"
    />
  );
}
