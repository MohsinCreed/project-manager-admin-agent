// Compact, always-visible use-case list for the master-detail workspace.
// Highlights the active use case and supports quick filtering.
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useResourceList } from "../hooks/useResource.ts";

export function UseCaseMasterList({ activeId }: { activeId?: string }) {
  const { data, isPending } = useResourceList<any>("/usecases");
  const [q, setQ] = useState("");
  const term = q.toLowerCase();
  const useCases = (data ?? []).filter((u) =>
    `${u.useCaseNumber ?? ""} ${u.name ?? ""}`.toLowerCase().includes(term),
  );

  return (
    <div className="flex h-full flex-col gap-3">
      <Link
        to="/use-cases"
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" />
        All use cases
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
        ) : useCases.length ? (
          useCases.map((u) => (
            <Link
              key={u.id}
              to={`/use-cases/${u.id}`}
              className={cn(
                "truncate rounded-md px-2.5 py-1.5 text-sm transition-colors",
                u.id === activeId
                  ? "bg-accent font-medium text-accent-foreground"
                  : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
              )}
            >
              {u.useCaseNumber ? `${u.useCaseNumber} · ${u.name}` : u.name}
            </Link>
          ))
        ) : (
          <p className="px-2 py-4 text-xs text-muted-foreground">No matches.</p>
        )}
      </div>
    </div>
  );
}
