// A single inline-editable table cell. Click to edit; Enter/blur saves, Esc
// cancels. Select editors save immediately on change. Used by DataTable for
// the badge/enum and short-text columns flagged `editable` in their ColumnSpec.
import { useEffect, useRef, useState } from "react";
import { Check, Pencil, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { EditableSpec } from "../types.ts";

export function InlineEditCell({
  value,
  editable,
  display,
  onSave,
}: {
  value: string;
  editable: EditableSpec;
  display: React.ReactNode;
  onSave: (next: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing && editable.type === "text") inputRef.current?.focus();
  }, [editing, editable.type]);

  const commit = (next: string) => {
    setEditing(false);
    if (next !== value) onSave(next);
  };

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
        className="group/edit flex w-full items-center gap-1.5 rounded px-1 py-0.5 text-left hover:bg-accent"
        title="Click to edit"
      >
        <span className="truncate">{display}</span>
        <Pencil className="ml-auto size-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/edit:opacity-100" />
      </button>
    );
  }

  if (editable.type === "select") {
    return (
      <Select
        defaultOpen
        value={draft}
        onValueChange={(v) => commit(v)}
        onOpenChange={(open) => {
          if (!open) setEditing(false);
        }}
      >
        <SelectTrigger size="sm" className="h-7 w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {editable.options?.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <Input
        ref={inputRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit(draft);
          if (e.key === "Escape") setEditing(false);
        }}
        className="h-7"
      />
      <button
        type="button"
        onClick={() => commit(draft)}
        className={cn("rounded p-1 text-green-600 hover:bg-accent")}
        title="Save"
      >
        <Check className="size-3.5" />
      </button>
      <button
        type="button"
        onClick={() => setEditing(false)}
        className="rounded p-1 text-muted-foreground hover:bg-accent"
        title="Cancel"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
