// Compact, always-visible customer list for the master-detail workspace.
// Highlights the active customer and supports quick filtering.
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useResourceList } from "../hooks/useResource.ts";

export function CustomerMasterList({ activeId }: { activeId?: string }) {
  const { data, isPending } = useResourceList<any>("/customers");
  const [q, setQ] = useState("");
  const customers = (data ?? []).filter((c) =>
    c.name?.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="flex h-full flex-col gap-3">
      <Link
        to="/customers"
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        All customers
      </Link>

      <div className="relative">
        <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter…"
          className="h-8 pl-8"
        />
      </div>

      <div className="flex flex-col gap-0.5 overflow-y-auto">
        {isPending ? (
          Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))
        ) : customers.length ? (
          customers.map((c) => (
            <Link
              key={c.id}
              to={`/customers/${c.id}`}
              className={cn(
                "truncate rounded-md px-2.5 py-1.5 text-sm transition-colors",
                c.id === activeId
                  ? "bg-accent font-medium text-accent-foreground"
                  : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
              )}
            >
              {c.name}
            </Link>
          ))
        ) : (
          <p className="px-2 py-4 text-xs text-muted-foreground">No matches.</p>
        )}
      </div>
    </div>
  );
}
