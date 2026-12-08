import { FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { IngestJob, IngestPhase } from "@/types/ingest";

interface JobStatusPanelProps {
    phase: IngestPhase;
    job: IngestJob;
    jobError: string | null;
    onUploadMore: () => void;
}

const AMBER = "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300";

export default function JobStatusPanel({ phase, job, jobError, onUploadMore }: JobStatusPanelProps) {
    const isQueued = job.status.toLowerCase() === "queued";
    const isTerminal = phase === "success" || phase === "failed" || phase === "timeout";

    let badge: { label: string; className: string; spinner?: boolean } | null = null;
    if (phase === "polling" && isQueued) {
        badge = { label: "Queued", className: "bg-muted text-muted-foreground" };
    } else if (phase === "polling") {
        badge = { label: "Processing", className: AMBER, spinner: true };
    } else if (phase === "success") {
        badge = { label: "Success", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300" };
    } else if (phase === "failed") {
        badge = { label: "Failed", className: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" };
    } else if (phase === "timeout") {
        badge = { label: "Still processing", className: AMBER };
    }

    return (
        <div role="status" aria-live="polite" className="rounded-xl border p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium">Job</span>
                <span className="font-mono text-sm">{job.job_id}</span>
                {badge && (
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${badge.className}`}>
                        {badge.spinner && <Loader2 className="h-3 w-3 animate-spin" />}
                        {badge.label}
                    </span>
                )}
            </div>
            <p className="text-xs text-muted-foreground">Server status: {job.status}</p>

            <ul className="space-y-1">
                {job.files.map((name) => (
                    <li key={name} className="flex items-center gap-2">
                        <FileText className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span className="truncate text-sm">{name}</span>
                    </li>
                ))}
            </ul>

            {phase === "success" && (
                <p className="text-sm text-emerald-700 dark:text-emerald-300">Ingested {job.chunks} chunks.</p>
            )}
            {phase === "failed" && jobError && (
                <p className="text-sm text-red-700 dark:text-red-300">{jobError}</p>
            )}
            {phase === "timeout" && (
                <p className="text-sm">
                    Still processing after 5 minutes. Check back later using job ID {job.job_id}.
                </p>
            )}

            {isTerminal && (
                <Button type="button" variant="outline" onClick={onUploadMore}>
                    Upload more
                </Button>
            )}
        </div>
    );
}
