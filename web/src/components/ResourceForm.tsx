import { useState } from "react";
import type { FieldSpec } from "../types.ts";
import { toDateInput, toDateTimeInput } from "../format.ts";

interface Props {
  title: string;
  fields: FieldSpec[];
  initial?: Record<string, any> | null;
  onCancel: () => void;
  onSubmit: (values: Record<string, string>) => Promise<void> | void;
}

function prefill(field: FieldSpec, initial?: Record<string, any> | null): string {
  const v = initial ? initial[field.name] : undefined;
  if (v === undefined || v === null) return "";
  switch (field.type) {
    case "date":
      return toDateInput(v);
    case "datetime":
      return toDateTimeInput(v);
    case "json":
      return typeof v === "string" ? v : JSON.stringify(v, null, 2);
    case "list":
      return Array.isArray(v) ? v.join("\n") : String(v);
    default:
      return String(v);
  }
}

export function ResourceForm({ title, fields, initial, onCancel, onSubmit }: Props) {
  const [values, setValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const f of fields) init[f.name] = prefill(f, initial);
    return init;
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (name: string, value: string) => setValues((v) => ({ ...v, [name]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit(values);
    } catch (err: any) {
      setError(err?.message ?? "Save failed");
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <form onSubmit={submit}>
          {fields.map((f) => (
            <div className="field" key={f.name}>
              <label>
                {f.label}
                {f.required ? <span className="req"> *</span> : null}
              </label>
              {f.type === "select" ? (
                <select
                  value={values[f.name]}
                  required={f.required}
                  onChange={(e) => set(f.name, e.target.value)}
                >
                  <option value="">— none —</option>
                  {f.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : f.type === "textarea" || f.type === "json" || f.type === "list" ? (
                <textarea
                  value={values[f.name]}
                  placeholder={f.placeholder}
                  required={f.required}
                  rows={f.type === "textarea" ? 3 : 2}
                  onChange={(e) => set(f.name, e.target.value)}
                />
              ) : (
                <input
                  type={f.type === "datetime" ? "datetime-local" : f.type === "date" ? "date" : "text"}
                  value={values[f.name]}
                  placeholder={f.placeholder}
                  required={f.required}
                  onChange={(e) => set(f.name, e.target.value)}
                />
              )}
            </div>
          ))}
          {error ? <p className="error">{error}</p> : null}
          <div className="modal-actions">
            <button type="button" className="secondary" onClick={onCancel} disabled={busy}>
              Cancel
            </button>
            <button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
