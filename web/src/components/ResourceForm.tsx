// Spec-driven modal form: shadcn Dialog + react-hook-form + Zod validation.
// Renders inputs/selects/combobox/textarea from FieldSpec[]. Form values are
// strings (the API coerces them back to Date/array/JSON server-side). Supports
// inline validation, Cmd/Ctrl+Enter submit, and clear saving states.
import { useEffect, useMemo, type ReactNode } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { buildZodSchema, type FieldSpec } from "../types.ts";
import { toDateInput, toDateTimeInput } from "../format.ts";
import { Combobox } from "./Combobox.tsx";
import { FileUploadField } from "./FileUploadField.tsx";

const NONE = "__none__";

interface Props {
  title: string;
  fields: FieldSpec[];
  initial?: Record<string, any> | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: Record<string, string>) => Promise<void> | void;
  submitting?: boolean;
  /** Passed to `file` fields so uploads can be organised per customer. */
  customerId?: string;
  /** Optional extra UI rendered below a given field (keyed by field name). */
  fieldSlots?: Record<string, (ctx: FieldSlotCtx) => ReactNode>;
}

export interface FieldSlotCtx {
  /** Id of the record being edited, or undefined when creating a new one. */
  recordId?: string;
  getValue: (name: string) => string;
  setValue: (name: string, value: string) => void;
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

export function ResourceForm({
  title,
  fields,
  initial,
  open,
  onOpenChange,
  onSubmit,
  submitting,
  customerId,
  fieldSlots,
}: Props) {
  const schema = useMemo(() => buildZodSchema(fields), [fields]);
  const defaults = useMemo(() => {
    const d: Record<string, string> = {};
    // Skip display fields: they are read-only and must not enter the form
    // state, or they'd be sent back to the API on submit.
    for (const f of fields) {
      if (f.type === "display") continue;
      d[f.name] = prefill(f, initial);
    }
    return d;
  }, [fields, initial]);

  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Record<string, string>>({
    resolver: zodResolver(schema as any),
    defaultValues: defaults,
  });

  // Re-seed when the dialog opens or the edited record changes.
  useEffect(() => {
    if (open) reset(defaults);
  }, [open, defaults, reset]);

  const submit = handleSubmit(async (values) => {
    await onSubmit(values);
  });

  const busy = submitting || isSubmitting;

  // Subscribe to all values so slots re-render as fields change.
  const values = watch();
  const slotCtx: FieldSlotCtx = {
    recordId: initial?.id,
    getValue: (name) => values[name] ?? "",
    setValue: (name, value) => setValue(name, value, { shouldDirty: true }),
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[85vh] gap-0 overflow-y-auto sm:max-w-lg"
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit();
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">
            Fill in the fields and save.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4 py-2">
          {fields.map((f) => {
            const err = errors[f.name]?.message as string | undefined;
            return (
              <div key={f.name} className="space-y-1.5">
                <Label htmlFor={f.name}>
                  {f.label}
                  {f.required ? (
                    <span className="text-destructive"> *</span>
                  ) : null}
                </Label>

                {f.type === "display" ? (
                  <Input
                    id={f.name}
                    value={prefill(f, initial) || "—"}
                    readOnly
                    disabled
                  />
                ) : f.type === "select" ? (
                  <Controller
                    control={control}
                    name={f.name}
                    render={({ field }) => (
                      <Select
                        value={field.value === "" ? NONE : field.value}
                        onValueChange={(v) =>
                          field.onChange(v === NONE ? "" : v)
                        }
                      >
                        <SelectTrigger
                          id={f.name}
                          className="w-full"
                          aria-invalid={!!err}
                        >
                          <SelectValue placeholder="— none —" />
                        </SelectTrigger>
                        <SelectContent>
                          {!f.required && (
                            <SelectItem value={NONE}>— none —</SelectItem>
                          )}
                          {f.options?.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                ) : f.type === "combobox" ? (
                  <Controller
                    control={control}
                    name={f.name}
                    render={({ field }) => (
                      <Combobox
                        options={f.groups ? [] : (f.options ?? [])}
                        groups={f.groups}
                        value={field.value}
                        onChange={field.onChange}
                        placeholder={f.placeholder ?? "Select…"}
                        clearable={!f.required}
                      />
                    )}
                  />
                ) : f.type === "file" ? (
                  <Controller
                    control={control}
                    name={f.name}
                    render={({ field }) => (
                      <FileUploadField
                        id={f.name}
                        value={field.value}
                        onChange={field.onChange}
                        customerId={customerId}
                        invalid={!!err}
                      />
                    )}
                  />
                ) : f.type === "textarea" || f.type === "json" || f.type === "list" ? (
                  <Textarea
                    id={f.name}
                    rows={f.type === "textarea" ? 3 : 2}
                    placeholder={f.placeholder}
                    aria-invalid={!!err}
                    className={f.type === "json" ? "font-mono text-xs" : undefined}
                    {...register(f.name)}
                  />
                ) : (
                  <Input
                    id={f.name}
                    type={
                      f.type === "datetime"
                        ? "datetime-local"
                        : f.type === "date"
                          ? "date"
                          : "text"
                    }
                    placeholder={f.placeholder}
                    aria-invalid={!!err}
                    {...register(f.name)}
                  />
                )}

                {f.hint && !err ? (
                  <p className="text-xs text-muted-foreground">{f.hint}</p>
                ) : null}
                {err ? <p className="text-xs text-destructive">{err}</p> : null}
                {fieldSlots?.[f.name]?.(slotCtx) ?? null}
              </div>
            );
          })}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
