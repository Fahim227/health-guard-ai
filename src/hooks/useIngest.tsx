import { useEffect, useRef, useState } from "react";
import type { IngestJob, IngestPhase, JobOutcome } from "@/types/ingest";
import { ingestService } from "@/services/ingest.service";

export const POLL_INTERVAL_MS = 2000;
export const POLL_TIMEOUT_MS = 5 * 60 * 1000;
export const MAX_CONSECUTIVE_POLL_FAILURES = 3;

// module-level so the React compiler lint does not treat the timer callbacks as render-time code
function now() {
    return Date.now();
}

export function classifyJob(job: IngestJob): JobOutcome {
    const s = job.status.toUpperCase();
    if (job.error) return "failed";
    if (s === "FAILURE" || s === "FAILED" || s === "ERROR") return "failed";
    if (s === "SUCCESS") return "success";
    return "pending";
}

export function useIngest() {
    const [phase, setPhase] = useState<IngestPhase>("idle");
    const [job, setJob] = useState<IngestJob | null>(null);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [jobError, setJobError] = useState<string | null>(null);

    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const cancelledRef = useRef(false);
    const busyRef = useRef(false);
    // identifies the current upload/job; results from older runs are ignored
    const runIdRef = useRef(0);
    const startedAtRef = useRef(0);
    const failuresRef = useRef(0);
    const onSuccessRef = useRef<(() => void) | undefined>(undefined);

    useEffect(() => {
        cancelledRef.current = false;
        return () => {
            cancelledRef.current = true;
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, []);

    function clearTimer() {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    }

    function isStale(runId: number) {
        return cancelledRef.current || runIdRef.current !== runId;
    }

    function settle(runId: number, current: IngestJob) {
        const outcome = classifyJob(current);
        if (outcome === "success") {
            busyRef.current = false;
            setPhase("success");
            onSuccessRef.current?.();
        } else if (outcome === "failed") {
            busyRef.current = false;
            setPhase("failed");
            setJobError(current.error || `Job ended with status ${current.status}`);
        } else {
            setPhase("polling");
            schedulePoll(runId, current.job_id);
        }
    }

    function schedulePoll(runId: number, jobId: string) {
        clearTimer();
        timerRef.current = setTimeout(() => poll(runId, jobId), POLL_INTERVAL_MS);
    }

    async function poll(runId: number, jobId: string) {
        timerRef.current = null;
        if (isStale(runId)) return;

        if (now() - startedAtRef.current >= POLL_TIMEOUT_MS) {
            busyRef.current = false;
            setPhase("timeout");
            return;
        }

        try {
            const data = await ingestService.getJob(jobId);
            if (isStale(runId)) return;
            failuresRef.current = 0;
            setJob(data);
            settle(runId, data);
        }
        catch (error) {
            if (isStale(runId)) return;
            failuresRef.current += 1;
            if (failuresRef.current < MAX_CONSECUTIVE_POLL_FAILURES) {
                schedulePoll(runId, jobId);
            } else {
                const message = error instanceof Error ? error.message : "Failed to get job status";
                busyRef.current = false;
                setPhase("failed");
                setJobError(`Could not check job status: ${message}`);
            }
        }
    }

    async function upload(files: File[], diseaseType: string, opts?: { onSuccess?: () => void }) {
        if (busyRef.current || phase === "uploading" || phase === "polling") return;
        if (files.length === 0 || !diseaseType) return;

        clearTimer();
        busyRef.current = true;
        const runId = ++runIdRef.current;
        failuresRef.current = 0;
        onSuccessRef.current = opts?.onSuccess;
        setPhase("uploading");
        setJob(null);
        setUploadError(null);
        setJobError(null);

        try {
            const data = await ingestService.upload(files, diseaseType);
            if (isStale(runId)) return;
            startedAtRef.current = now();
            setJob(data);
            settle(runId, data);
        }
        catch (error) {
            if (isStale(runId)) return;
            busyRef.current = false;
            setUploadError(error instanceof Error ? error.message : "Failed to upload files");
            setPhase("idle");
        }
    }

    function reset() {
        clearTimer();
        runIdRef.current += 1;
        busyRef.current = false;
        setPhase("idle");
        setJob(null);
        setUploadError(null);
        setJobError(null);
    }

    function clearUploadError() {
        setUploadError(null);
    }

    return { phase, job, uploadError, jobError, upload, reset, clearUploadError }
}
