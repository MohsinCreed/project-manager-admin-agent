import { useEffect, useState } from "react";
import { Loader2, Pencil, Save, X } from "lucide-react";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function BusinessProcessTab({
  customerId,
}: {
  customerId: string;
  onChanged?: () => void;
}) {
  const [value, setValue] = useState("");
  const [saved, setSaved] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<"view" | "edit">("view");

  useEffect(() => {
    setLoading(true);
    fetch(`/api/customers/${customerId}`)
      .then((r) => r.json())
      .then((data) => {
        const doc = data.businessProcessDoc ?? "";
        setValue(doc);
        setSaved(doc);
      })
      .catch(() => toast.error("Failed to load business process document"))
      .finally(() => setLoading(false));
  }, [customerId]);

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch(`/api/customers/${customerId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ businessProcessDoc: value }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? res.statusText);
      }
      setSaved(value);
      setMode("view");
      toast.success("Saved");
    } catch (err: any) {
      toast.error(err?.message ?? "Save failed");
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    setValue(saved);
    setMode("view");
  }

  const dirty = value !== saved;

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground py-8">
        <Loader2 className="size-4 animate-spin" />
        Loading…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {mode === "edit" ? (dirty ? "Unsaved changes" : "No changes") : "Business Process Document"}
        </p>
        <div className="flex items-center gap-2">
          {mode === "view" ? (
            <Button size="sm" variant="outline" onClick={() => setMode("edit")}>
              <Pencil className="size-4" />
              Edit
            </Button>
          ) : (
            <>
              <Button size="sm" variant="ghost" onClick={handleCancel} disabled={saving}>
                <X className="size-4" />
                Cancel
              </Button>
              <Button size="sm" onClick={handleSave} disabled={saving || !dirty}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                Save
              </Button>
            </>
          )}
        </div>
      </div>

      {mode === "edit" ? (
        <Textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="No business process documentation yet. Run 'Update Business Processes' from a meeting, or type directly here."
          className="min-h-[480px] font-mono text-sm resize-y"
        />
      ) : saved ? (
        <div className="rounded-md border border-border bg-card p-5 text-sm leading-relaxed [&_h1]:text-xl [&_h1]:font-semibold [&_h1]:mb-3 [&_h1]:mt-5 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mb-2 [&_h2]:mt-4 [&_h3]:text-base [&_h3]:font-medium [&_h3]:mb-2 [&_h3]:mt-3 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-3 [&_li]:mb-1 [&_strong]:font-semibold [&_em]:italic [&_code]:font-mono [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-xs [&_pre]:bg-muted [&_pre]:p-3 [&_pre]:rounded [&_pre]:overflow-x-auto [&_pre]:mb-3 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground [&_blockquote]:mb-3 [&_hr]:border-border [&_hr]:my-4">
          <ReactMarkdown>{saved}</ReactMarkdown>
        </div>
      ) : (
        <div className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No business process documentation yet. Run &quot;Update Business Processes&quot; from a meeting, or click <strong>Edit</strong> to write directly.
        </div>
      )}
    </div>
  );
}
