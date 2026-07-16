// Orchestrates a resource: list (TanStack Query) + DataTable + ResourceForm +
// delete confirmation. Per-column filtering/sorting now lives in the ColumnSpec
// (handled inside DataTable); this component owns create/edit/delete flow,
// optimistic mutations, toasts, and empty/loading/error states.
import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useBulkDeleteResource,
  useCreateResource,
  useDeleteResource,
  useResourceList,
  useUpdateResource,
} from "../hooks/useResource.ts";
import type { ColumnSpec, FieldSpec } from "../types.ts";
import { DataTable } from "./DataTable.tsx";
import { ResourceForm, type FieldSlotCtx } from "./ResourceForm.tsx";
import type { ReactNode } from "react";

interface Props {
  title: string;
  /** API path, e.g. "/usecases". */
  apiPath: string;
  columns: ColumnSpec[];
  fields: FieldSpec[];
  /** Fixed scope merged into the list query AND create/update body (e.g. { customerId }). */
  scope?: Record<string, string>;
  /** If set, the first table column links here. */
  linkTo?: (row: any) => string;
  /** Called after any successful create/update/delete (e.g. to refresh counts). */
  onChanged?: () => void;
  newLabel?: string;
  /** Singular noun for the form/toasts; defaults to title without a trailing "s". */
  noun?: string;
  /** Optional one-line description shown under the title. */
  description?: string;
  /** Optional extra UI rendered below a given form field (keyed by field name). */
  fieldSlots?: Record<string, (ctx: FieldSlotCtx) => ReactNode>;
  /** Optional extra buttons rendered next to the "New X" button in the header. */
  actions?: ReactNode;
}

export function ResourceManager({
  title,
  apiPath,
  columns,
  fields,
  scope,
  linkTo,
  onChanged,
  newLabel,
  noun,
  description,
  fieldSlots,
  actions,
}: Props) {
  const singular = noun ?? title.replace(/s$/, "");
  const [editing, setEditing] = useState<any | "new" | null>(null);
  const [deleting, setDeleting] = useState<any | null>(null);
  const [bulkDeleting, setBulkDeleting] = useState<any[] | null>(null);

  const list = useResourceList(apiPath, scope);
  const rows = list.data ?? [];

  const createMut = useCreateResource(apiPath, singular);
  const updateMut = useUpdateResource(apiPath, singular);
  const deleteMut = useDeleteResource(apiPath, singular);
  const bulkDeleteMut = useBulkDeleteResource(apiPath, singular);

  const formOpen = editing !== null;

  const save = async (values: Record<string, string>) => {
    const body = { ...values, ...scope };
    try {
      if (editing === "new") {
        await createMut.mutateAsync(body);
      } else {
        await updateMut.mutateAsync({ id: editing.id, body });
      }
      onChanged?.();
      setEditing(null);
    } catch {
      // Toast already fired by the mutation; keep the dialog open to retry.
    }
  };

  const inlineSave = (row: any, field: string, value: string) => {
    updateMut.mutate(
      { id: row.id, body: { [field]: value } },
      { onSuccess: () => onChanged?.() },
    );
  };

  const confirmDelete = () => {
    if (!deleting) return;
    deleteMut.mutate(deleting.id, { onSuccess: () => onChanged?.() });
    setDeleting(null);
  };

  const confirmBulkDelete = () => {
    if (!bulkDeleting?.length) return;
    bulkDeleteMut.mutate(
      bulkDeleting.map((r) => r.id),
      { onSuccess: () => onChanged?.() },
    );
    setBulkDeleting(null);
  };

  const emptyState = (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-card/50 py-14 text-center">
      <p className="text-sm text-muted-foreground">
        No {title.toLowerCase()} yet.
      </p>
      <Button onClick={() => setEditing("new")}>
        <Plus className="size-4" />
        {newLabel ?? `New ${singular.toLowerCase()}`}
      </Button>
    </div>
  );

  return (
    <section className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {actions}
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" />
            {newLabel ?? `New ${singular.toLowerCase()}`}
          </Button>
        </div>
      </div>

      {list.isError ? (
        <p className="text-sm text-destructive">
          {(list.error as any)?.message ?? "Failed to load."}
        </p>
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          loading={list.isPending}
          linkTo={linkTo}
          onEdit={(r) => setEditing(r)}
          onDelete={(r) => setDeleting(r)}
          onBulkDelete={(rs) => setBulkDeleting(rs)}
          onInlineSave={inlineSave}
          emptyState={emptyState}
        />
      )}

      <ResourceForm
        title={`${editing === "new" ? "New" : "Edit"} ${singular}`}
        fields={fields}
        initial={editing === "new" ? null : editing}
        open={formOpen}
        onOpenChange={(o) => !o && setEditing(null)}
        onSubmit={save}
        submitting={createMut.isPending || updateMut.isPending}
        customerId={scope?.customerId}
        fieldSlots={fieldSlots}
      />

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this {singular.toLowerCase()}?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={bulkDeleting !== null}
        onOpenChange={(o) => !o && setBulkDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {bulkDeleting?.length ?? 0}{" "}
              {(bulkDeleting?.length ?? 0) === 1
                ? singular.toLowerCase()
                : `${singular.toLowerCase()}s`}
              ?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmBulkDelete}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
