import { Link } from "react-router-dom";
import type { ColumnSpec } from "../types.ts";

interface Props {
  rows: any[];
  columns: ColumnSpec[];
  onEdit: (row: any) => void;
  onDelete: (row: any) => void;
  /** If set, the first column links to this path (e.g. customer detail). */
  linkTo?: (row: any) => string;
}

export function DataTable({ rows, columns, onEdit, onDelete, linkTo }: Props) {
  if (!rows.length) return <p className="muted">No records yet.</p>;
  return (
    <table className="data">
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.key}>{c.label}</th>
          ))}
          <th className="actions-col">Actions</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            {columns.map((c, i) => {
              const content = c.render ? c.render(row) : (row[c.key] ?? "");
              const isFirst = i === 0;
              return (
                <td key={c.key}>
                  {isFirst && linkTo ? <Link to={linkTo(row)}>{content}</Link> : content}
                </td>
              );
            })}
            <td className="actions">
              <button className="link" onClick={() => onEdit(row)}>
                Edit
              </button>
              <button className="link danger" onClick={() => onDelete(row)}>
                Delete
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
