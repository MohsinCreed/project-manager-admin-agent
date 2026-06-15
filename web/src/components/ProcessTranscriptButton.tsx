// Sends a saved meeting's transcript to the backend for AI processing, then
// fills the form's summary field with the result. Rendered as a field slot
// below the transcript upload in the meeting form.
import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { api } from "../api.ts";

interface Props {
  /** Saved meeting id; processing is only possible on a persisted meeting. */
  meetingId?: string;
  /** Stored transcript path; the button is hidden when empty. */
  transcriptPath: string;
  /** Receives the generated summary so the parent can update the form. */
  onProcessed: (summary: string) => void;
}

export function ProcessTranscriptButton({ meetingId, transcriptPath, onProcessed }: Props) {
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();

  // Need both a transcript and a saved meeting (the endpoint is /meetings/:id/process).
  if (!meetingId || !transcriptPath) return null;

  const process = async () => {
    setBusy(true);
    try {
      const res = await api.create<{ summary: string; itemsCreated: number }>(
        `/meetings/${meetingId}/process`,
        {},
      );
      onProcessed(res.summary);
      toast.success(`Transcript processed — ${res.itemsCreated} item(s) created`);
      // Requirements (items) and the meeting summary changed server-side.
      qc.invalidateQueries({ queryKey: ["/items"] });
      qc.invalidateQueries({ queryKey: ["/meetings"] });
    } catch (err: any) {
      toast.error(err?.message ?? "Processing failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button type="button" variant="outline" onClick={process} disabled={busy}>
      {busy ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <Sparkles className="size-4" />
      )}
      {busy ? "Processing…" : "Process transcript"}
    </Button>
  );
}
