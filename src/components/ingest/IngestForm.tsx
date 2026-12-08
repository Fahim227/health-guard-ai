"use client"

import React, { useRef, useState } from "react";
import { FileText, FileUp, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Diseases } from "@/data/DiseaseType";
import { useIngest } from "@/hooks/useIngest";
import JobStatusPanel from "./JobStatusPanel";

function isPdf(file: File) {
    return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

function formatSize(bytes: number) {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function IngestForm() {
    const [diseaseEnum, setDiseaseEnum] = useState("");
    const [files, setFiles] = useState<File[]>([]);
    const [rejected, setRejected] = useState<string[]>([]);
    const inputRef = useRef<HTMLInputElement>(null);
    const { phase, job, uploadError, jobError, upload, reset, clearUploadError } = useIngest();

    const busy = phase === "uploading" || phase === "polling";

    function resetFields() {
        setFiles([]);
        setRejected([]);
        setDiseaseEnum("");
        if (inputRef.current) inputRef.current.value = "";
    }

    function handleFilesChange(e: React.ChangeEvent<HTMLInputElement>) {
        const selected = Array.from(e.target.files ?? []);
        const pdfs = selected.filter(isPdf);
        setFiles((prev) => [
            ...prev,
            ...pdfs.filter(
                (f) => !prev.some((p) => p.name === f.name && p.size === f.size && p.lastModified === f.lastModified)
            ),
        ]);
        setRejected(selected.filter((f) => !isPdf(f)).map((f) => f.name));
        e.target.value = "";
        clearUploadError();
    }

    function removeFile(index: number) {
        setFiles((prev) => prev.filter((_, i) => i !== index));
        clearUploadError();
    }

    function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        upload(files, diseaseEnum, { onSuccess: resetFields });
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
                <label htmlFor="ingest-disease" className="text-sm font-medium">Disease</label>
                <select
                    id="ingest-disease"
                    value={diseaseEnum}
                    onChange={(e) => { setDiseaseEnum(e.target.value); clearUploadError(); }}
                    disabled={busy}
                    className="h-11 w-full rounded-xl bg-muted px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                    <option value="" disabled>Select a disease</option>
                    {Diseases.map((d) => (
                        <option key={d.enum} value={d.enum}>{d.name}</option>
                    ))}
                </select>
            </div>

            <div className="space-y-2">
                <input
                    ref={inputRef}
                    id="ingest-files"
                    type="file"
                    multiple
                    accept="application/pdf,.pdf"
                    onChange={handleFilesChange}
                    disabled={busy}
                    className="sr-only"
                />
                <label
                    htmlFor="ingest-files"
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm hover:bg-muted cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}
                >
                    <FileUp className="h-4 w-4" />
                    Choose PDF files
                </label>
                {rejected.length > 0 && (
                    <p className="text-sm text-amber-600 dark:text-amber-400">
                        Only PDF files are allowed. Skipped: {rejected.join(", ")}
                    </p>
                )}
            </div>

            <div className="space-y-2">
                {files.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No files selected.</p>
                ) : (
                    <>
                        <p className="text-sm font-medium">{files.length} {files.length === 1 ? "file" : "files"} selected</p>
                        <ul className="space-y-2">
                            {files.map((file, index) => (
                                <li key={`${file.name}-${file.size}-${file.lastModified}`} className="flex items-center gap-3 rounded-xl border p-2">
                                    <FileText className="h-4 w-4 shrink-0 text-emerald-600" />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-medium">{file.name}</p>
                                    </div>
                                    <span className="text-xs text-muted-foreground">{formatSize(file.size)}</span>
                                    <button
                                        type="button"
                                        onClick={() => removeFile(index)}
                                        disabled={busy}
                                        aria-label={`Remove ${file.name}`}
                                        className="rounded-lg p-1 hover:bg-muted disabled:opacity-40"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </>
                )}
            </div>

            <Button
                type="submit"
                disabled={!diseaseEnum || files.length === 0 || busy}
                className="h-10 rounded-xl bg-emerald-600 px-4 text-white hover:bg-emerald-700"
            >
                {phase === "uploading" ? (
                    <><Loader2 className="h-4 w-4 animate-spin" /> Uploading…</>
                ) : phase === "polling" ? (
                    <><Loader2 className="h-4 w-4 animate-spin" /> Processing…</>
                ) : (
                    "Upload"
                )}
            </Button>

            {uploadError && (
                <div role="alert" className="rounded-xl border border-red-500 bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
                    Upload failed: {uploadError}
                </div>
            )}

            {job && (
                <JobStatusPanel
                    phase={phase}
                    job={job}
                    jobError={jobError}
                    onUploadMore={() => { reset(); resetFields(); }}
                />
            )}
        </form>
    );
}
