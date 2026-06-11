import { LayoutGrid } from "lucide-react";

export function CrossCustomerPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Cross-Customer</h1>
        <p className="text-sm text-muted-foreground">
          Roll-up views across all customers.
        </p>
      </div>

      <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-card/50 py-20 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <LayoutGrid className="size-6" />
        </div>
        <div className="space-y-1">
          <p className="font-medium">Coming soon</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            A consolidated view of requirements, to-dos, and bottlenecks across
            every customer will live here.
          </p>
        </div>
      </div>
    </div>
  );
}
