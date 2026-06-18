import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BrainCircuit, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useResourceList } from "../hooks/useResource.ts";

interface SearchResult {
  id: string;
  name: string;
  description: string;
  useCaseName?: string;
  hasEmbedding: boolean;
  score: number;
}

function scoreBadge(score: number) {
  if (score >= 0.4) return <span className="rounded-full bg-green-500/15 px-2 py-0.5 text-xs font-medium text-green-600">{score.toFixed(3)}</span>;
  if (score >= 0.2) return <span className="rounded-full bg-yellow-500/15 px-2 py-0.5 text-xs font-medium text-yellow-600">{score.toFixed(3)}</span>;
  return <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{score.toFixed(3)}</span>;
}

export function EmbeddingsPage() {
  const queryClient = useQueryClient();
  const capabilities = useResourceList<any>("/capabilities");

  const [backfilling, setBackfilling] = useState(false);
  const [reembedding, setReembedding] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResult[] | null>(null);

  const caps = capabilities.data ?? [];
  const total = caps.length;
  const embedded = caps.filter((c: any) => (c.embedding?.length ?? 0) > 0).length;
  const missing = total - embedded;

  async function runBackfill(force: boolean) {
    const setter = force ? setReembedding : setBackfilling;
    setter(true);
    try {
      const res = await fetch(`/api/capabilities/backfill-embeddings${force ? "?force=true" : ""}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? res.statusText);
      toast.success(data.message);
      await queryClient.invalidateQueries({ queryKey: ["/capabilities"] });
    } catch (err: any) {
      toast.error(err?.message ?? "Backfill failed");
    } finally {
      setter(false);
    }
  }

  async function handleSearch() {
    if (!searchText.trim()) return;
    setSearching(true);
    setResults(null);
    try {
      const res = await fetch("/api/embeddings/search", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: searchText.trim(), topK: 20 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? res.statusText);
      setResults(data);
    } catch (err: any) {
      toast.error(err?.message ?? "Search failed");
    } finally {
      setSearching(false);
    }
  }

  // When not searching, show all caps sorted: unembedded first
  const statusRows = [...caps].sort((a: any, b: any) => {
    const aEmb = (a.embedding?.length ?? 0) > 0 ? 1 : 0;
    const bEmb = (b.embedding?.length ?? 0) > 0 ? 1 : 0;
    if (aEmb !== bEmb) return aEmb - bEmb;
    return (a.name as string).localeCompare(b.name as string);
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-semibold">Embeddings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Inspect capability embedding status and test similarity matching.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => runBackfill(false)}
            disabled={backfilling || reembedding || missing === 0}
          >
            <BrainCircuit className="size-4" />
            {backfilling ? "Backfilling…" : `Backfill Missing (${missing})`}
          </Button>
          <Button
            variant="outline"
            onClick={() => runBackfill(true)}
            disabled={backfilling || reembedding || total === 0}
          >
            <BrainCircuit className="size-4" />
            {reembedding ? "Re-embedding…" : "Re-embed All"}
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="flex gap-4">
        {[
          { label: "Total capabilities", value: total },
          { label: "Embedded", value: embedded },
          { label: "Missing", value: missing },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-lg border bg-card px-4 py-3 min-w-[140px]">
            <div className="text-2xl font-semibold">{value}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
          </div>
        ))}
        {total > 0 && (
          <div className="rounded-lg border bg-card px-4 py-3 min-w-[140px]">
            <div className="text-2xl font-semibold">{Math.round((embedded / total) * 100)}%</div>
            <div className="text-xs text-muted-foreground mt-0.5">Coverage</div>
          </div>
        )}
      </div>

      {/* Similarity search */}
      <div className="rounded-lg border bg-card p-4 flex flex-col gap-3">
        <div className="font-medium text-sm">Similarity Search</div>
        <p className="text-xs text-muted-foreground">
          Paste a requirement description to see which capabilities would match and at what score.
          The auto-link threshold is <code className="font-mono">CAPABILITY_MATCH_MIN_SCORE</code> (default 0.4).
        </p>
        <Textarea
          placeholder="e.g. Customer wants to schedule recurring jobs and get notified when they fail…"
          value={searchText}
          onChange={(e) => {
            setSearchText(e.target.value);
            if (!e.target.value.trim()) setResults(null);
          }}
          className="min-h-[80px] resize-y font-mono text-sm"
        />
        <div className="flex justify-end">
          <Button onClick={handleSearch} disabled={searching || !searchText.trim()}>
            {searching ? "Searching…" : "Search"}
          </Button>
        </div>

        {results && (
          <div className="mt-1 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="pb-2 text-left w-8">#</th>
                  <th className="pb-2 text-left">Capability</th>
                  <th className="pb-2 text-left">Use Case</th>
                  <th className="pb-2 text-left">Score</th>
                  <th className="pb-2 text-left w-10">Emb.</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r, i) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="py-2 text-muted-foreground">{i + 1}</td>
                    <td className="py-2 pr-4">
                      <div className="font-medium">{r.name}</div>
                      {r.description && (
                        <div className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{r.description}</div>
                      )}
                    </td>
                    <td className="py-2 pr-4 text-muted-foreground text-xs">{r.useCaseName ?? "—"}</td>
                    <td className="py-2 pr-4">{scoreBadge(r.score)}</td>
                    <td className="py-2">
                      {r.hasEmbedding
                        ? <CheckCircle2 className="size-4 text-green-500" />
                        : <XCircle className="size-4 text-muted-foreground" />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {results.length === 0 && (
              <p className="text-sm text-muted-foreground py-4 text-center">No capabilities found.</p>
            )}
          </div>
        )}
      </div>

      {/* All capabilities status table */}
      {!results && (
        <div className="rounded-lg border bg-card">
          <div className="px-4 py-3 border-b">
            <span className="font-medium text-sm">Capability Status</span>
            <span className="ml-2 text-xs text-muted-foreground">unembedded shown first</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="px-4 py-2 text-left">Name</th>
                  <th className="px-4 py-2 text-left">Use Case</th>
                  <th className="px-4 py-2 text-left w-24">Embedded</th>
                </tr>
              </thead>
              <tbody>
                {statusRows.map((c: any) => {
                  const isEmbedded = (c.embedding?.length ?? 0) > 0;
                  return (
                    <tr key={c.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="px-4 py-2 font-medium">{c.name}</td>
                      <td className="px-4 py-2 text-muted-foreground text-xs">{c.useCase?.name ?? "—"}</td>
                      <td className="px-4 py-2">
                        {isEmbedded
                          ? <CheckCircle2 className="size-4 text-green-500" />
                          : <XCircle className="size-4 text-muted-foreground" />}
                      </td>
                    </tr>
                  );
                })}
                {statusRows.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-6 text-center text-muted-foreground text-sm">
                      No capabilities yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
