import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ResourceForm } from "../../components/ResourceForm.tsx";
import { FieldBadge } from "../../badges.tsx";
import { CUSTOMER_STATUS, toOptions } from "../../enums.ts";
import { useUpdateResource } from "../../hooks/useResource.ts";
import type { FieldSpec } from "../../types.ts";

const fields: FieldSpec[] = [
  { name: "name", label: "Name", type: "text", required: true },
  {
    name: "status",
    label: "Status",
    type: "select",
    options: toOptions(CUSTOMER_STATUS),
    required: true,
  },
  { name: "notes", label: "Notes", type: "textarea" },
];

const COUNTS: { key: string; label: string }[] = [
  { key: "meetings", label: "Meetings" },
  { key: "items", label: "Requirements" },
  { key: "todos", label: "To-dos" },
  { key: "bottlenecks", label: "Bottlenecks" },
  { key: "artifacts", label: "Artifacts" },
];

export function OverviewTab({
  customer,
  reload,
}: {
  customer: any;
  reload: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const counts = customer._count ?? {};
  const updateMut = useUpdateResource("/customers", "Customer");

  const save = async (values: Record<string, string>) => {
    try {
      await updateMut.mutateAsync({ id: customer.id, body: values });
      setEditing(false);
      reload();
    } catch {
      // toast already fired
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">Overview</h2>
        <Button variant="outline" onClick={() => setEditing(true)}>
          <Pencil className="size-4" />
          Edit customer
        </Button>
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {fields.map((f) => (
            <div key={f.name} className="space-y-0.5">
              <dt className="text-xs tracking-wide text-muted-foreground uppercase">
                {f.label}
              </dt>
              <dd className="text-sm whitespace-pre-wrap">
                {f.name === "status" ? (
                  <FieldBadge kind="customerStatus" value={customer.status} />
                ) : (
                  customer[f.name] || <span className="text-muted-foreground">—</span>
                )}
              </dd>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {COUNTS.map((c) => (
          <Card key={c.key}>
            <CardContent className="flex flex-col items-center gap-1 py-5">
              <span className="text-2xl font-semibold">{counts[c.key] ?? 0}</span>
              <span className="text-xs text-muted-foreground">{c.label}</span>
            </CardContent>
          </Card>
        ))}
      </div>

      <ResourceForm
        title="Edit Customer"
        fields={fields}
        initial={customer}
        open={editing}
        onOpenChange={setEditing}
        onSubmit={save}
        submitting={updateMut.isPending}
      />
    </section>
  );
}
