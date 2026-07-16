import { useState } from "react";
import { Loader2, FileText, ListChecks, Link2, Boxes, Building2 } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";

interface Props {
  meetingId?: string;
  transcriptPath: string;
  onSummaryProcessed: (summary: string) => void;
}

export function TranscriptActionsPanel({ meetingId, transcriptPath, onSummaryProcessed }: Props) {
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [reqBusy, setReqBusy] = useState(false);
  const [matchUcBusy, setMatchUcBusy] = useState(false);
  const [matchCapBusy, setMatchCapBusy] = useState(false);
  const [bpBusy, setBpBusy] = useState(false);
  const qc = useQueryClient();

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
      qc.invalidateQueries({ queryKey: ["/customers"] });
      toast.success("Business processes document updated");
    });

  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" size="sm" onClick={handleSummary} disabled={summaryBusy}>
        {summaryBusy ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />}
        {summaryBusy ? "Extracting…" : "Extract Summary"}
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={handleRequirements} disabled={reqBusy}>
        {reqBusy ? <Loader2 className="size-4 animate-spin" /> : <ListChecks className="size-4" />}
        {reqBusy ? "Extracting…" : "Extract Requirements"}
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={handleMatchUseCases} disabled={matchUcBusy}>
        {matchUcBusy ? <Loader2 className="size-4 animate-spin" /> : <Link2 className="size-4" />}
        {matchUcBusy ? "Matching…" : "Match Use Cases"}
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={handleMatchCapabilities} disabled={matchCapBusy}>
        {matchCapBusy ? <Loader2 className="size-4 animate-spin" /> : <Boxes className="size-4" />}
        {matchCapBusy ? "Matching…" : "Match Capabilities"}
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={handleBusinessProcesses} disabled={bpBusy}>
        {bpBusy ? <Loader2 className="size-4 animate-spin" /> : <Building2 className="size-4" />}
        {bpBusy ? "Updating…" : "Update Business Processes"}
      </Button>
    </div>
  );
}
