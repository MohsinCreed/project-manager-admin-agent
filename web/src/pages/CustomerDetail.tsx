import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api.ts";
import { OverviewTab } from "./tabs/OverviewTab.tsx";
import { MeetingsTab } from "./tabs/MeetingsTab.tsx";
import { RequirementsTab } from "./tabs/RequirementsTab.tsx";
import { TodosTab } from "./tabs/TodosTab.tsx";
import { BottlenecksTab } from "./tabs/BottlenecksTab.tsx";
import { ArtifactsTab } from "./tabs/ArtifactsTab.tsx";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "meetings", label: "Meetings" },
  { key: "requirements", label: "Requirements" },
  { key: "todos", label: "To-dos" },
  { key: "bottlenecks", label: "Bottlenecks" },
  { key: "artifacts", label: "Artifacts" },
];

export function CustomerDetail() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get("tab") ?? "overview";
  const [customer, setCustomer] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    if (!id) return;
    api
      .get("/customers", id)
      .then(setCustomer)
      .catch((err) => setError(err?.message ?? "Failed to load customer"));
  }, [id]);

  useEffect(() => {
    reload();
  }, [reload]);

  if (error) return <p className="error">{error}</p>;
  if (!customer || !id) return <p className="muted">Loading…</p>;

  const setTab = (key: string) => setSearchParams({ tab: key });

  return (
    <div className="detail">
      <div className="breadcrumb">
        <Link to="/customers">← Customers</Link>
        <h1>{customer.name}</h1>
      </div>

      <nav className="tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={t.key === tab ? "tab active" : "tab"}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div className="tab-body">
        {tab === "overview" && <OverviewTab customer={customer} reload={reload} />}
        {tab === "meetings" && <MeetingsTab customerId={id} onChanged={reload} />}
        {tab === "requirements" && <RequirementsTab customerId={id} onChanged={reload} />}
        {tab === "todos" && <TodosTab customerId={id} onChanged={reload} />}
        {tab === "bottlenecks" && <BottlenecksTab customerId={id} onChanged={reload} />}
        {tab === "artifacts" && <ArtifactsTab customerId={id} onChanged={reload} />}
      </div>
    </div>
  );
}
