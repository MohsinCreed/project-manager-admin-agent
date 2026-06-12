// Upload control for a transcript file. The field value is the stored relative
// path string (e.g. "uploads/<customerId>/<ts>_<name>"); it saves with the
// meeting through the normal CRUD body. Uploading just swaps that string.
import { useRef, useState } from "react";
import { Loader2, Paperclip, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api } from "../api.ts";

interface Props {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  /** Needed to organise the upload folder; uploads are disabled without it. */
  customerId?: string;
  invalid?: boolean;
}

/** Display name from a stored path: basename with the "<timestamp>_" prefix removed. */
function displayName(pathValue: string): string {
  const base = pathValue.split(/[\\/]/).pop() ?? pathValue;
  return base.replace(/^\d+_/, "");
}

export function FileUploadField({ id, value, onChange, customerId, invalid }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const pick = () => inputRef.current?.click();

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;
    if (!customerId) {
      toast.error("Save the customer first before uploading a transcript");
      return;
    }
    const form = new FormData();
    form.append("customerId", customerId);
    form.append("file", file);
    setBusy(true);
    try {
      const res = await api.upload<{ path: string; filename: string }>(
        "/uploads/transcript",
        form,
      );
      onChange(res.path);
      toast.success("Transcript uploaded");
    } catch (err: any) {
      toast.error(err?.message ?? "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <input ref={inputRef} type="file" className="hidden" onChange={onFile} />

      {value ? (
        <div
          className="flex items-center gap-2 rounded-md border bg-card/50 px-3 py-2 text-sm"
          aria-invalid={invalid}
        >
          <Paperclip className="size-4 shrink-0 text-muted-foreground" />
          <a
            href={`/api/uploads/transcript/download?path=${encodeURIComponent(value)}`}
            target="_blank"
            rel="noreferrer"
            className="min-w-0 flex-1 truncate text-foreground underline-offset-4 hover:underline"
            title={displayName(value)}
          >
            {displayName(value)}
          </a>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={pick}
            disabled={busy}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : "Replace"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8"
            onClick={() => onChange("")}
            disabled={busy}
            aria-label="Remove transcript"
          >
            <X className="size-4" />
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          id={id}
          onClick={pick}
          disabled={busy}
          aria-invalid={invalid}
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Upload className="size-4" />
          )}
          {busy ? "Uploading…" : "Upload transcript"}
        </Button>
      )}
    </div>
  );
}
