import type { IngestJob } from "@/types/ingest";
import { apiClient } from "./api-client";

export const ingestService = {
    upload(files: File[], diseaseType: string) {
        const formData = new FormData();
        files.forEach((file) => formData.append("files", file, file.name));
        formData.append("disease_type", diseaseType);
        return apiClient.postForm<IngestJob>("/ingest/upload", formData);
    },
    getJob(jobId: string) {
        return apiClient.postEmpty<IngestJob>(`/ingest/jobs/${encodeURIComponent(jobId)}`);
    },
}
