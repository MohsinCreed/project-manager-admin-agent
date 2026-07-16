import { useEffect, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { Loader2, Pencil, Save, X } from "lucide-react";
import ReactMarkdown from "react-markdown";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { FieldBadge } from "../badges.tsx";
import { useResourceItem, useUpdateResource } from "../hooks/useResource.ts";

// Shared ReactMarkdown prose styling (kept in sync with BusinessProcessTab).
const MARKDOWN_PROSE =
  "text-sm leading-relaxed [&_h1]:text-xl [&_h1]:font-semibold [&_h1]:mb-3 [&_h1]:mt-5 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mb-2 [&_h2]:mt-4 [&_h3]:text-base [&_h3]:font-medium [&_h3]:mb-2 [&_h3]:mt-3 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-3 [&_li]:mb-1 [&_strong]:font-semibold [&_em]:italic [&_code]:font-mono [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-xs [&_pre]:bg-muted [&_pre]:p-3 [&_pre]:rounded [&_pre]:overflow-x-auto [&_pre]:mb-3 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground [&_blockquote]:mb-3 [&_hr]:border-border [&_hr]:my-4";

function EditableSection({
  label,
  value,
  onSave,
  render,
  placeholder,
  mono = false,
  minHeight = "min-h-[160px]",
}: {
  label: string;
  value: string;
  onSave: (next: string) => Promise<void>;
  render: (saved: string) => ReactNode;
  placeholder: string;
  mono?: boolean;
  minHeight?: string;
}) {
  const [mode, setMode] = useState<"view" | "edit">("view");
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);

  // Keep the draft aligned with the loaded value when not actively editing.
  useEffect(() => {
    if (mode === "view") setDraft(value);
  }, [value, mode]);

  const dirty = draft !== value;

  async function handleSave() {
    setSaving(true);
    try {
      await onSave(draft);
      setMode("view");
    } catch {
      // Toast already fired by the mutation; stay in edit mode to retry.
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    setDraft(value);
    setMode("view");
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">{label}</h2>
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
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={placeholder}
          className={`${minHeight} resize-y ${mono ? "font-mono text-sm" : "text-sm"}`}
        />
      ) : value ? (
        render(value)
      ) : (
        <div className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Nothing yet — click <strong>Edit</strong> to add.
        </div>
      )}
    </section>
  );
}

export function UseCaseDetail() {
  const { id } = useParams<{ id: string }>();
  const { data: useCase, isPending, isError, error } = useResourceItem<any>(
    "/usecases",
    id,
  );
  const updateMut = useUpdateResource("/usecases", "Use Case");

  if (isError)
    return (
      <p className="text-sm text-destructive">
        {(error as any)?.message ?? "Failed to load use case."}
      </p>
    );
  if (isPending || !useCase || !id)
    return (
      <div className="space-y-4">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );

  const title = useCase.useCaseNumber
    ? `${useCase.useCaseNumber} · ${useCase.name}`
    : useCase.name;

  const saveField = (field: "summary" | "capabilitiesDoc") => (next: string) =>
    updateMut.mutateAsync({ id, body: { [field]: next } }).then(() => {});

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to="/use-cases">Use Cases</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-semibold">{useCase.name}</h1>
          <FieldBadge kind="featureStatus" value={useCase.status} />
        </div>
      </div>

      <EditableSection
        label="Summary"
        value={useCase.summary ?? ""}
        onSave={saveField("summary")}
        placeholder="A short summary of this use case."
        minHeight="min-h-[120px]"
        render={(saved) => (
          <div className="rounded-md border border-border bg-card p-5 text-sm leading-relaxed whitespace-pre-wrap">
            {saved}
          </div>
        )}
      />

      <EditableSection
        label="Capabilities"
        value={useCase.capabilitiesDoc ?? ""}
        onSave={saveField("capabilitiesDoc")}
        placeholder="Write or paste the capabilities document in markdown."
        mono
        minHeight="min-h-[480px]"
        render={(saved) => (
          <div className={`rounded-md border border-border bg-card p-5 ${MARKDOWN_PROSE}`}>
            <ReactMarkdown>{saved}</ReactMarkdown>
          </div>
        )}
      />
    </div>
  );
}
