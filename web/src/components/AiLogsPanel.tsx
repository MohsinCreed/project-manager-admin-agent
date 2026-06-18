import { useState } from "react";
import { ScrollText, RefreshCw, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

interface AiLogEntry {
  timestamp: string;
  meetingId: string;
  step: "summary" | "requirements" | "business-processes";
  provider: string;
  model: string;
  success: boolean;
  durationMs: number;
  error?: string;
  itemCount?: number;
}

const STEP_LABEL: Record<AiLogEntry["step"], string> = {
  summary: "Summary",
  requirements: "Requirements",
  "business-processes": "Business Processes",
};

function formatDuration(ms: number) {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  } catch {
    return iso;
  }
}

export function AiLogsPanel() {
  const [open, setOpen] = useState(false);
  const [logs, setLogs] = useState<AiLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);

  async function fetchLogs() {
    setLoading(true);
    try {
      const res = await fetch("/api/logs/ai?limit=100");
      if (res.ok) setLogs(await res.json());
    } finally {
      setLoading(false);
    }
  }

  function handleOpen(o: boolean) {
    setOpen(o);
    if (o) fetchLogs();
  }

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger asChild>
        <button className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground w-full">
          <ScrollText className="size-4" />
          AI Logs
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader className="flex flex-row items-center justify-between shrink-0">
          <DialogTitle>AI Processing Logs</DialogTitle>
          <Button variant="ghost" size="sm" onClick={fetchLogs} disabled={loading} className="mr-6">
            {loading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            Refresh
          </Button>
        </DialogHeader>

        <div className="overflow-y-auto flex-1 pr-1">
          {logs.length === 0 && !loading && (
            <p className="text-sm text-muted-foreground py-8 text-center">No AI calls logged yet.</p>
          )}

          <div className="flex flex-col gap-2">
            {logs.map((entry, i) => (
              <div
                key={i}
                className={`rounded-md border p-3 text-sm ${entry.success ? "border-green-800/40 bg-green-950/20" : "border-red-800/40 bg-red-950/20"}`}
              >
                <div className="flex items-center gap-2 flex-wrap">
                  {entry.success
                    ? <CheckCircle2 className="size-4 text-green-500 shrink-0" />
                    : <XCircle className="size-4 text-red-500 shrink-0" />}
                  <Badge variant="outline" className="text-xs">{STEP_LABEL[entry.step]}</Badge>
                  <span className="text-muted-foreground">{formatTime(entry.timestamp)}</span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-muted-foreground">{formatDuration(entry.durationMs)}</span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-xs text-muted-foreground">{entry.model}</span>
                  {entry.itemCount !== undefined && (
                    <span className="ml-auto text-xs text-muted-foreground">
                      {entry.itemCount} item{entry.itemCount !== 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                {entry.error && (
                  <div className="mt-2">
                    <button
                      className="text-xs text-red-400 hover:underline text-left"
                      onClick={() => setExpandedIdx(expandedIdx === i ? null : i)}
                    >
                      {expandedIdx === i ? "Hide error" : "Show error"}
                    </button>
                    {expandedIdx === i && (
                      <pre className="mt-1 text-xs text-red-300 whitespace-pre-wrap break-all bg-red-950/40 rounded p-2">
                        {entry.error}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
