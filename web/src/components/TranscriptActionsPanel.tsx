import { useState } from "react";
import { Loader2, FileText, ListChecks, Building2 } from "lucide-react";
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
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? data.message ?? res.statusText);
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
    runStep("requirements", setReqBusy, (data) => {
      qc.invalidateQueries({ queryKey: ["/items"] });
      toast.success(
        `${data.itemsCreated} requirement(s) extracted${data.capabilitiesMatched ? `, ${data.capabilitiesMatched} capability match(es)` : ""}`,
      );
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
      <Button type="button" variant="outline" size="sm" onClick={handleBusinessProcesses} disabled={bpBusy}>
        {bpBusy ? <Loader2 className="size-4 animate-spin" /> : <Building2 className="size-4" />}
        {bpBusy ? "Updating…" : "Update Business Processes"}
      </Button>
    </div>
  );
}
