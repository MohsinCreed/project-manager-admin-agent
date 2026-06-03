import { ResourceManager } from "../../components/ResourceManager.tsx";
import { ARTIFACT_TYPE, toOptions } from "../../enums.ts";
import type { ColumnSpec, FieldSpec } from "../../types.ts";

const columns: ColumnSpec[] = [
  { key: "type", label: "Type" },
  { key: "path", label: "Path" },
  { key: "version", label: "Version" },
];

const fields: FieldSpec[] = [
  { name: "type", label: "Type", type: "select", options: toOptions(ARTIFACT_TYPE), required: true },
  { name: "path", label: "Path", type: "text", required: true },
  { name: "version", label: "Version", type: "text", required: true },
];

export function ArtifactsTab({ customerId, onChanged }: { customerId: string; onChanged?: () => void }) {
  return (
    <ResourceManager
      title="Artifacts"
      apiPath="/artifacts"
      columns={columns}
      fields={fields}
      scope={{ customerId }}
      onChanged={onChanged}
      newLabel="New artifact"
    />
  );
}
