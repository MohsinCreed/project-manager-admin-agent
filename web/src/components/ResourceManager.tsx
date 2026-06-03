import { useCallback, useEffect, useState } from "react";
import { api } from "../api.ts";
import type { ColumnSpec, FieldSpec, FilterSpec } from "../types.ts";
import { DataTable } from "./DataTable.tsx";
import { ResourceForm } from "./ResourceForm.tsx";

interface Props {
  title: string;
  /** API path, e.g. "/capabilities". */
  apiPath: string;
  columns: ColumnSpec[];
  fields: FieldSpec[];
  /** Fixed scope merged into list query AND create/update body (e.g. { customerId }). */
  scope?: Record<string, string>;
  /** Optional filter dropdowns shown above the table. */
  filters?: FilterSpec[];
  /** If set, the first table column links here. */
  linkTo?: (row: any) => string;
  /** Called after any successful create/update/delete (e.g. to refresh counts). */
  onChanged?: () => void;
  newLabel?: string;
  /** Singular noun for the form title; defaults to title without a trailing "s". */
  noun?: string;
}

export function ResourceManager({
  title,
  apiPath,
  columns,
  fields,
  scope,
  filters,
  linkTo,
  onChanged,
  newLabel,
  noun,
}: Props) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<any | "new" | null>(null);
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = { ...scope, ...filterValues };
      setRows(await api.list(apiPath, query));
    } catch (err: any) {
      setError(err?.message ?? "Failed to load");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiPath, JSON.stringify(scope), JSON.stringify(filterValues)]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (values: Record<string, string>) => {
    const body = { ...values, ...scope };
    if (editing === "new") await api.create(apiPath, body);
    else await api.update(apiPath, editing.id, body);
    setEditing(null);
    await load();
    onChanged?.();
  };

  const remove = async (row: any) => {
    if (!confirm("Delete this record?")) return;
    try {
      await api.remove(apiPath, row.id);
      await load();
      onChanged?.();
    } catch (err: any) {
      alert(err?.message ?? "Delete failed");
    }
  };

  return (
    <section className="resource">
      <div className="resource-head">
        <h2>{title}</h2>
        <button onClick={() => setEditing("new")}>{newLabel ?? "New"}</button>
      </div>

      {filters?.length ? (
        <div className="filters">
          {filters.map((f) => (
            <label key={f.name}>
              {f.label}
              <select
                value={filterValues[f.name] ?? ""}
                onChange={(e) =>
                  setFilterValues((v) => ({ ...v, [f.name]: e.target.value }))
                }
              >
                <option value="">All</option>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ) : null}

      {error ? <p className="error">{error}</p> : null}
      {loading ? (
        <p className="muted">Loading…</p>
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          linkTo={linkTo}
          onEdit={(r) => setEditing(r)}
          onDelete={remove}
        />
      )}

      {editing !== null ? (
        <ResourceForm
          title={`${editing === "new" ? "New" : "Edit"} ${noun ?? title.replace(/s$/, "")}`}
          fields={fields}
          initial={editing === "new" ? null : editing}
          onCancel={() => setEditing(null)}
          onSubmit={save}
        />
      ) : null}
    </section>
  );
}
