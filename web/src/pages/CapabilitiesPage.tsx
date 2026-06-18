import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BrainCircuit, Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { ResourceManager } from "../components/ResourceManager.tsx";
import { selectFilter } from "../components/DataTable.tsx";
import { Button } from "@/components/ui/button";
import { useResourceList } from "../hooks/useResource.ts";
import { FEATURE_STATUS, toOptions } from "../enums.ts";
import type { ColumnSpec, FieldSpec } from "../types.ts";
import { api } from "../api.ts";
import {
  serializeCapabilitiesToCSV,
  parseCSV,
  triggerCSVDownload,
} from "../utils/csvUtils.ts";

export function CapabilitiesPage() {
  const useCases = useResourceList<any>("/usecases");
  const capabilities = useResourceList<any>("/capabilities");
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [syncing, setSyncing] = useState(false);

  async function handleSyncEmbeddings() {
    setSyncing(true);
    try {
      const res = await fetch("/api/capabilities/backfill-embeddings", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? res.statusText);
      toast.success(data.message);
    } catch (err: any) {
      toast.error(err?.message ?? "Embedding sync failed");
    } finally {
      setSyncing(false);
    }
  }

  function handleExport() {
    const rows = capabilities.data ?? [];
    const csv = serializeCapabilitiesToCSV(rows);
    triggerCSVDownload(csv, "capabilities.csv");
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    const text = await file.text();
    const rows = parseCSV(text);

    if (rows.length === 0 || !("name" in rows[0]) || !("status" in rows[0])) {
      toast.error("CSV missing required columns: name, status");
      return;
    }

    const useCaseMap = new Map<string, string>(
      (useCases.data ?? []).map((uc: any) => [uc.name.toLowerCase(), uc.id]),
    );
    const capabilityMap = new Map<string, string>(
      (capabilities.data ?? []).map((c: any) => [c.name.toLowerCase(), c.id]),
    );

    setImporting(true);
    let created = 0, updated = 0, failed = 0;
    const errors: string[] = [];

    for (const row of rows) {
      const { id, name, status, description, useCaseName, followsName } = row;
      if (!name?.trim() || !status?.trim()) {
        errors.push(`Row "${name || "(no name)"}" skipped: missing name or status`);
        failed++;
        continue;
      }

      const useCaseId = useCaseName?.trim()
        ? (useCaseMap.get(useCaseName.trim().toLowerCase()) ?? null)
        : null;
      const followsId = followsName?.trim()
        ? (capabilityMap.get(followsName.trim().toLowerCase()) ?? null)
        : null;

      if (useCaseName?.trim() && !useCaseId) {
        console.warn(`CSV import: use case "${useCaseName}" not found, setting useCaseId to null for row "${name}"`);
      }
      if (followsName?.trim() && !followsId) {
        console.warn(`CSV import: capability "${followsName}" not found, setting followsId to null for row "${name}"`);
      }

      const body = {
        name: name.trim(),
        status: status.trim(),
        description: description ?? "",
        useCaseId,
        followsId,
      };

      try {
        if (id?.trim()) {
          await api.update("/capabilities", id.trim(), body);
          updated++;
        } else {
          const created_cap = await api.create("/capabilities", body);
          capabilityMap.set(name.trim().toLowerCase(), created_cap.id);
          created++;
        }
      } catch (err: any) {
        errors.push(`Row "${name}": ${err?.message ?? "unknown error"}`);
        failed++;
      }
    }

    await queryClient.invalidateQueries({ queryKey: ["/capabilities"] });
    setImporting(false);

    if (failed === 0) {
      toast.success(`Imported ${created} new, updated ${updated}`);
    } else {
      toast.warning(`Imported ${created} new, updated ${updated}, ${failed} failed — see console`);
      console.error("CSV import errors:", errors);
    }
  }

  const useCaseFilterOptions = (useCases.data ?? []).map((uc: any) => ({
    value: uc.name as string,
    label: uc.name as string,
  }));

  const useCaseOptions = (useCases.data ?? []).map((uc: any) => ({
    value: uc.id,
    label: uc.name,
  }));

  const capabilityOptions = (capabilities.data ?? []).map((c: any) => ({
    value: c.id,
    label: c.name,
  }));

  const columns: ColumnSpec[] = [
    { key: "name", label: "Name", sortable: true, filter: "text" },
    {
      key: "useCase",
      label: "Use Case",
      accessor: (r) => r.useCase?.name ?? "",
      render: (r) => r.useCase?.name ?? <span className="text-muted-foreground">—</span>,
      filter: useCaseFilterOptions.length ? { select: useCaseFilterOptions } : undefined,
    },
    {
      key: "follows",
      label: "Follows",
      accessor: (r) => r.follows?.name ?? "",
      render: (r) =>
        r.follows?.name ? (
          <span className="text-muted-foreground text-sm">{r.follows.name}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: "status",
      label: "Status",
      badge: "featureStatus",
      filter: selectFilter(FEATURE_STATUS),
      editable: { type: "select", options: toOptions(FEATURE_STATUS) },
    },
    {
      key: "description",
      label: "Description",
      className: "max-w-[320px]",
      render: (r) =>
        r.description ? (
          <span className="line-clamp-2 text-sm" title={r.description}>
            {r.description}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
  ];

  const fields: FieldSpec[] = [
    {
      name: "useCaseId",
      label: "Use Case",
      type: "combobox",
      options: useCaseOptions,
      placeholder: "Search use cases…",
    },
    {
      name: "followsId",
      label: "Follows",
      type: "combobox",
      options: capabilityOptions,
      placeholder: "Search capabilities…",
    },
    { name: "name", label: "Name", type: "text", required: true },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: toOptions(FEATURE_STATUS),
      required: true,
    },
    { name: "description", label: "Description (markdown)", type: "textarea", required: true },
  ];

  const csvActions = (
    <>
      <Button
        variant="outline"
        onClick={handleSyncEmbeddings}
        disabled={syncing}
      >
        <BrainCircuit className="size-4" />
        {syncing ? "Syncing…" : "Sync Embeddings"}
      </Button>
      <Button
        variant="outline"
        onClick={handleExport}
        disabled={!capabilities.data}
      >
        <Download className="size-4" />
        Export CSV
      </Button>
      <Button
        variant="outline"
        onClick={() => fileInputRef.current?.click()}
        disabled={importing || !useCases.data || !capabilities.data}
      >
        <Upload className="size-4" />
        {importing ? "Importing…" : "Import CSV"}
      </Button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv"
        className="hidden"
        onChange={handleImport}
      />
    </>
  );

  return (
    <ResourceManager
      title="Capabilities"
      apiPath="/capabilities"
      columns={columns}
      fields={fields}
      newLabel="New capability"
      noun="Capability"
      description="Capabilities that belong to use cases and can be linked to customer requirements."
      actions={csvActions}
    />
  );
}
