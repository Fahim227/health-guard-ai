export interface IngestJob {
    job_id: string;
    status: string; // casing is not consistent: "queued", "SUCCESS", ...
    files: string[];
    chunks: number;
    error: string | null;
}

export type JobOutcome = "success" | "failed" | "pending";
export type IngestPhase = "idle" | "uploading" | "polling" | "success" | "failed" | "timeout";
