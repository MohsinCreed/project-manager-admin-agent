import { useState } from "react";
import { Loader2, FileText, ListChecks, Link2, Boxes, Building2 } from "lucide-react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useResourceList } from "../hooks/useResource.ts";

interface Props {
  meetingId?: string;
  customerId: string;
  transcriptPath: string;
  summary: string;
  onSummaryProcessed: (summary: string) => void;
}

// Traffic-light styling for a step button. running > done > todo.
// Colors follow the green/red Tailwind precedent in AiLogsPanel, plus amber.
function stepStyle(busy: boolean, done: boolean): { btn: string; dot: string } {
  if (busy) {
    return { btn: "border-amber-800/40 bg-amber-950/20 text-amber-200", dot: "bg-amber-400" };
  }
  if (done) {
    return { btn: "border-green-800/40 bg-green-950/20 text-green-300", dot: "bg-green-500" };
  }
  return { btn: "border-red-800/40 bg-red-950/20 text-red-300", dot: "bg-red-500" };
}

export function TranscriptActionsPanel({
  meetingId,
  customerId,
  transcriptPath,
  summary,
  onSummaryProcessed,
}: Props) {
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [reqBusy, setReqBusy] = useState(false);
  const [matchUcBusy, setMatchUcBusy] = useState(false);
  const [matchCapBusy, setMatchCapBusy] = useState(false);
  const [bpBusy, setBpBusy] = useState(false);
  // Business processes are stored per-customer (cumulative), so there's no
  // item/doc signal tied to THIS transcript. Instead we read the AI processing
  // log (persisted, per-meeting) — OR'd with a session flag for instant feedback
  // right after a run, before the log query refetches.
  const [bpRanThisSession, setBpRanThisSession] = useState(false);
  const qc = useQueryClient();

  // Shares the Requirements tab's cache key; filtered to this meeting client-side
  // (the /items endpoint doesn't filter by meetingId).
  const items = useResourceList<any>("/items", { customerId }, !!meetingId && !!customerId);
  const mine = (items.data ?? []).filter(
    (i) => i.meetingId === meetingId && i.meta?.source === "transcript",
  );

  // Per-meeting completed steps from the AI log (drives the business-processes
  // button's persisted, transcript-specific "done" state). Key is prefixed with
  // "/meetings" so the existing ["/meetings"] invalidation refreshes it too.
  const status = useQuery<{ steps: string[] }>({
    queryKey: ["/meetings", "processing-status", meetingId],
    queryFn: () =>
      fetch(`/api/meetings/${meetingId}/processing-status`).then((r) => r.json()),
    enabled: !!meetingId,
  });

  const summaryDone = !!summary.trim();
  const reqDone = mine.length > 0;
  const matchUcDone = mine.some((i) => i.matchedUseCase != null);
  const matchCapDone = mine.some((i) => i.matchedCapability != null);
  const bpDone = bpRanThisSession || !!status.data?.steps?.includes("business-processes");

  if (!meetingId || !transcriptPath) return null;

  async function runStep(
    endpoint: string,
    setBusy: (v: boolean) => void,
    onSuccess: (data: any) => void,
  ) {
    setBusy(true);
    try {
      const res = await fetch(`/api/meetings/${meetingId}/process/${endpoint}`, { method: "POST" });
      // Parse defensively: a dropped/empty response must not surface as
      // "Unexpected end of JSON input".
      const text = await res.text();
      let data: any = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        // Non-JSON body (e.g. proxy/HTML error page) — leave data null.
      }
      if (!res.ok) {
        throw new Error(data?.error ?? data?.message ?? `Request failed (${res.status} ${res.statusText})`);
      }
      if (!data) throw new Error("Empty response from server — the step may still be running.");
      onSuccess(data);
    } catch (err: any) {
      toast.error(err?.message ?? "Processing failed");
    } finally {
      setBusy(false);
    }
  }

  const handleSummary = () =>
    runStep("summary", setSummaryBusy, (data) => {
      onSummaryProcessed(data.summary);
      qc.invalidateQueries({ queryKey: ["/meetings"] });
      toast.success("Meeting summary extracted");
    });

  const handleRequirements = () =>
    runStep("requirements/extract", setReqBusy, (data) => {
      qc.invalidateQueries({ queryKey: ["/items"] });
      toast.success(`${data.itemsCreated} requirement(s) extracted`);
    });

  const handleMatchUseCases = () =>
    runStep("requirements/match-usecases", setMatchUcBusy, (data) => {
      qc.invalidateQueries({ queryKey: ["/items"] });
      toast.success(`${data.itemsUpdated} matched to use cases`);
    });

  const handleMatchCapabilities = () =>
    runStep("requirements/match-capabilities", setMatchCapBusy, (data) => {
      qc.invalidateQueries({ queryKey: ["/items"] });
      toast.success(`${data.itemsUpdated} matched to capabilities`);
    });

  const handleBusinessProcesses = () =>
    runStep("business-processes", setBpBusy, () => {
      setBpRanThisSession(true);
      qc.invalidateQueries({ queryKey: ["/customers"] });
      // Refresh the per-meeting processing-status query (["/meetings"] prefix).
      qc.invalidateQueries({ queryKey: ["/meetings"] });
      toast.success("Business processes document updated");
    });

  const steps = [
    { busy: summaryBusy, done: summaryDone, onClick: handleSummary, icon: FileText, idle: "Extract Summary", running: "Extracting…" },
    { busy: reqBusy, done: reqDone, onClick: handleRequirements, icon: ListChecks, idle: "Extract Requirements", running: "Extracting…" },
    { busy: matchUcBusy, done: matchUcDone, onClick: handleMatchUseCases, icon: Link2, idle: "Match Use Cases", running: "Matching…" },
    { busy: matchCapBusy, done: matchCapDone, onClick: handleMatchCapabilities, icon: Boxes, idle: "Match Capabilities", running: "Matching…" },
    { busy: bpBusy, done: bpDone, onClick: handleBusinessProcesses, icon: Building2, idle: "Update Business Processes", running: "Updating…" },
  ];

  return (
    <div className="flex flex-wrap gap-2">
      {steps.map((s, i) => {
        const style = stepStyle(s.busy, s.done);
        const Icon = s.icon;
        return (
          <Button
            key={i}
            type="button"
            variant="outline"
            size="sm"
            onClick={s.onClick}
            disabled={s.busy}
            className={style.btn}
          >
            <span className={cn("size-2 shrink-0 rounded-full", style.dot)} />
            {s.busy ? <Loader2 className="size-4 animate-spin" /> : <Icon className="size-4" />}
            {s.busy ? s.running : s.idle}
          </Button>
        );
      })}
    </div>
  );
}
