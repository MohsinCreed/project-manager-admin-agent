import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="app">
      <header className="topnav">
        <span className="brand">Project Manager · Admin</span>
        <nav>
          <NavLink to="/customers">Customers</NavLink>
          <NavLink to="/capabilities">Capabilities</NavLink>
        </nav>
      </header>
      <main className="content">{children}</main>
    </div>
  );
}
