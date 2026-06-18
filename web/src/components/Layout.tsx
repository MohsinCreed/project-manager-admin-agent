import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { Boxes, BrainCircuit, LayoutGrid, ListChecks, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { AiLogsPanel } from "@/components/AiLogsPanel";

const NAV = [
  { to: "/customers", label: "Customers", icon: Users },
  { to: "/use-cases", label: "Use Cases", icon: ListChecks },
  { to: "/capabilities", label: "Capabilities", icon: Boxes },
  { to: "/embeddings", label: "Embeddings", icon: BrainCircuit },
  { to: "/cross-customer", label: "Cross-Customer", icon: LayoutGrid },
];

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-[15rem_1fr]">
      <aside className="flex flex-col gap-1 border-r bg-sidebar px-3 py-4 text-sidebar-foreground">
        <div className="px-2 pb-4">
          <div className="text-sm font-semibold">Project Manager</div>
          <div className="text-xs text-muted-foreground">Admin Agent</div>
        </div>
        <nav className="flex flex-col gap-0.5">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-sidebar-primary/15 text-sidebar-primary"
                    : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )
              }
            >
              <Icon className="size-4" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto pt-4 border-t">
          <AiLogsPanel />
        </div>
      </aside>
      <main className="min-w-0 overflow-x-hidden px-6 py-6 lg:px-8">{children}</main>
    </div>
  );
}
