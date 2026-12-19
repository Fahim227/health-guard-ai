# Spec: `/ingest` page for uploading PDFs per disease, with job-status polling

## OPEN QUESTIONS (defaults below apply unless the user overrides them)
1. **Only two job status values are confirmed:** `"queued"` (lowercase, returned by the upload) and `"SUCCESS"` (uppercase, returned by the job endpoint). All status comparisons are case-insensitive. Default classification:
   - **success**: status is `SUCCESS` and `error` is null or empty.
   - **failure**: status is `FAILURE`, `FAILED` or `ERROR`, OR `error` is a non-empty string. A non-null `error` wins even when status is `SUCCESS`.
   - **in progress**: anything else (for example `queued`, `PENDING`, `STARTED`, `PROGRESS`).
   If the backend uses other terminal values (for example `REVOKED`), they will poll until the timeout.
2. **What "reset after success" covers.** Default: when the job reaches success, clear the selected files AND the disease. Nothing is reset when only the upload POST returns. On failure or timeout the selections are kept so the user can resubmit.
3. **Limits on file size or count.** None are known. Default: no client-side limit.
4. **Polling settings.** Default: every 2 s, give up after 5 min, and fail after 3 polling errors in a row. All three are constants and easy to change.

---

## 1. Backend contract (confirmed by the user)
Base URL: `process.env.NEXT_PUBLIC_API_URL`, the same base used for `/ask`.

- `POST {BASE}/ingest/upload`, multipart/form-data: one `files` part per PDF and one `disease_type` part. Response:
  `{"job_id":"deb497a3e8cf","status":"queued","files":["diabetes-explained_dw_-beng.pdf"],"chunks":0,"error":null}`
- `POST {BASE}/ingest/jobs/{job_id}`. This is **POST with no body and no headers**. The response has the same shape, for example:
  `{"job_id":"deb497a3e8cf","status":"SUCCESS","files":["diabetes-explained_dw_-beng.pdf"],"chunks":7,"error":null}`

## 2. Files

| Action | Path | Responsibility |
|---|---|---|
| MODIFY | `src/services/api-client.ts` | Add `postForm<T>` (multipart) and `postEmpty<T>` (POST with no body). Export both on `apiClient`. |
| CREATE | `src/types/ingest.ts` | `IngestJob`, `IngestPhase`, `JobOutcome` types. |
| CREATE | `src/services/ingest.service.ts` | `ingestService.upload(files, diseaseType)` and `ingestService.getJob(jobId)`. |
| CREATE | `src/hooks/useIngest.tsx` | Owns the upload and polling state machine, plus `classifyJob`. |
| CREATE | `src/components/ingest/IngestForm.tsx` | `"use client"` form: disease select, PDF picker, file list, submit, upload error banner. Renders `JobStatusPanel`. |
| CREATE | `src/components/ingest/JobStatusPanel.tsx` | Presentational panel: job_id, status badge, files, chunks or error, "Upload more" button. |
| CREATE | `src/app/ingest/page.tsx` | Route `/ingest`. A Server Component that renders the heading and `<IngestForm />`. |
| MODIFY | `src/components/Header.tsx` | Add an `Ingest` nav link. |

Do not touch any other files. Add no new dependencies.

## 3. Service layer

### 3.1 Pattern to follow
Copy from `src/services/api-client.ts` (`post`) and `src/services/chat.service.ts`. Reuse the module-level `BASE_URL` constant. Leave the existing `post` unchanged.

### 3.2 `api-client.ts` additions
```ts
async function postForm<T>(path: string, formData: FormData): Promise<T>
async function postEmpty<T>(path: string): Promise<T>
export const apiClient = { post, postForm, postEmpty };
```
- `postForm` calls `fetch(\`${BASE_URL}${path}\`, { method: "POST", body: formData })`. **Do NOT set `Content-Type`.** The browser sets the multipart boundary itself.
- `postEmpty` calls `fetch(\`${BASE_URL}${path}\`, { method: "POST" })` with no body and no headers.
- Both throw `new Error(\`Request failed (${res.status})\`)` when `!res.ok`. On success, both read `await res.text()` and return `(text ? JSON.parse(text) : {}) as T`. Put this logic in one private helper inside the file that both functions call.

### 3.3 `src/types/ingest.ts`
```ts
export interface IngestJob {
    job_id: string;
    status: string;          // casing is not consistent: "queued", "SUCCESS", ...
    files: string[];
    chunks: number;
    error: string | null;
}
export type JobOutcome = "success" | "failed" | "pending";
export type IngestPhase = "idle" | "uploading" | "polling" | "success" | "failed" | "timeout";
```

### 3.4 `src/services/ingest.service.ts`
```ts
export const ingestService = {
    upload(files: File[], diseaseType: string): Promise<IngestJob>,
    getJob(jobId: string): Promise<IngestJob>,
};
```
- `upload` builds the FormData exactly like this:
  ```ts
  const formData = new FormData();
  files.forEach((file) => formData.append("files", file, file.name));
  formData.append("disease_type", diseaseType);
  return apiClient.postForm<IngestJob>("/ingest/upload", formData);
  ```
  `diseaseType` is the selected `Disease.enum` from `src/data/DiseaseType.ts`, for example `"dengue"`.
- `getJob` returns `apiClient.postEmpty<IngestJob>(\`/ingest/jobs/${encodeURIComponent(jobId)}\`)`.

## 4. Hook: `src/hooks/useIngest.tsx`
Follow the structure and error-message style of `src/hooks/useChat.tsx`: `useState`, try/catch/finally, and `err instanceof Error ? err.message : fallback`.

### 4.1 Exports
```ts
export const POLL_INTERVAL_MS = 2000;
export const POLL_TIMEOUT_MS = 5 * 60 * 1000;
export const MAX_CONSECUTIVE_POLL_FAILURES = 3;

export function classifyJob(job: IngestJob): JobOutcome;

export function useIngest(): {
    phase: IngestPhase;
    job: IngestJob | null;          // latest job snapshot (from the upload, then from each poll)
    uploadError: string | null;     // the upload POST failed (no job was created)
    jobError: string | null;        // the job failed, or polling gave up after repeated errors
    upload: (files: File[], diseaseType: string, opts?: { onSuccess?: () => void }) => Promise<void>;
    reset: () => void;              // clears timers; phase = "idle"; job, uploadError, jobError = null
    clearUploadError: () => void;
};
```

### 4.2 `classifyJob`
Let `s = job.status.toUpperCase()`. The checks run in this order:
1. If `job.error` is a non-empty string, return `"failed"`.
2. If `s` is `FAILURE`, `FAILED` or `ERROR`, return `"failed"`.
3. If `s` is `SUCCESS`, return `"success"`.
4. Otherwise return `"pending"`.

### 4.3 `upload` behavior
- **Guard.** Return immediately if `phase` is `"uploading"` or `"polling"` (also check a ref, so a fast double call is blocked), or if `files.length === 0`, or if `diseaseType` is empty.
- **Start.** Clear any existing timer. Set `phase = "uploading"`, `job = null`, `uploadError = null`, `jobError = null`. Store `opts?.onSuccess` in a ref.
- **POST fails.** Set `uploadError` to the error message (fallback `"Failed to upload files"`) and set `phase = "idle"`. No job panel is shown.
- **POST succeeds.** Set `job = response` and record `startedAt = Date.now()` in a ref. Then call the shared **settle(job)** step:
  - `"success"`: set `phase = "success"` and call the stored `onSuccess`.
  - `"failed"`: set `phase = "failed"` and `jobError = job.error || \`Job ended with status ${job.status}\``.
  - `"pending"`: set `phase = "polling"` and schedule the next poll in `POLL_INTERVAL_MS`.

### 4.4 Polling
- Chain polls with `setTimeout`, **not** `setInterval`. The next poll is scheduled only after the current request settles, so requests never overlap. Keep the timer id in a ref.
- Each tick does the following:
  1. If `Date.now() - startedAt >= POLL_TIMEOUT_MS`, set `phase = "timeout"` and stop. Do not make another request.
  2. Call `await ingestService.getJob(job_id)`.
     - **Success:** reset the consecutive-failure counter to 0, set `job = response`, and run settle(response).
     - **Error:** increment the counter. If it is below `MAX_CONSECUTIVE_POLL_FAILURES`, schedule the next tick and leave `phase` as `"polling"`. Once it reaches the limit, set `phase = "failed"` and `jobError = \`Could not check job status: ${message}\``, then stop.
- **Unmount.** Use a `useEffect` cleanup that clears the timer and sets a `cancelledRef = true`. Any request that is still in flight must check `cancelledRef` (and that the job id still matches the current one) before it sets state or schedules another tick.
- **`reset()` and a new `upload()`** both clear the pending timer. A result that arrives for an old job id is ignored.
- Single active job only. There is no job history.

## 5. Component: `src/components/ingest/IngestForm.tsx`
- Put `"use client"` on the first line. Export a default `IngestForm` with no props.
- Local state: `diseaseEnum: string` (initially `""`), `files: File[]` (initially `[]`), `rejected: string[]` (initially `[]`). Use a `useRef<HTMLInputElement>` for the file input. Call `useIngest()`.
- `busy = phase === "uploading" || phase === "polling"`. **Every input is disabled while `busy`**: the select, the picker, the remove buttons and submit.
- Wrap everything in a `<form onSubmit>` with `e.preventDefault()`, following `src/components/chat/ChatInput.tsx`.
- `resetFields()` sets `files = []`, `rejected = []`, `diseaseEnum = ""`, and sets the file input's value to `""`.

### 5.1 Disease select (required)
- A native `<select>` with a visible `<label>` "Disease". The first option is `<option value="" disabled>Select a disease</option>`, followed by one `<option value={d.enum}>{d.name}</option>` for each entry in `Diseases` from `@/data/DiseaseType`.
- Style it like the search input in `src/components/disease/DiseaseSidebar.tsx`: `h-11 w-full rounded-xl bg-muted px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500`.
- On change, call `clearUploadError()`.

### 5.2 PDF picker
- A native `<input type="file" multiple accept="application/pdf,.pdf">` with `className="sr-only"` and an `id`.
- Trigger it with a `<label htmlFor>` styled as an outline button: the lucide `FileUp` icon plus "Choose PDF files", with `rounded-xl border px-4 py-2 text-sm hover:bg-muted cursor-pointer`. When `busy`, add `pointer-events-none opacity-50`.
- `onChange`:
  1. Take `Array.from(e.target.files ?? [])`.
  2. A file is a PDF if `file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")`.
  3. **Append** the PDFs to `files`. Skip any file whose `name`, `size` and `lastModified` all match a file already in the list.
  4. Set `rejected` to the names of the non-PDFs from this selection.
  5. Set `e.target.value = ""`.
  6. Call `clearUploadError()`.
- When `rejected.length > 0`, show `Only PDF files are allowed. Skipped: a.docx, b.png` in `text-sm text-amber-600 dark:text-amber-400`.
- Drag-and-drop is out of scope.

### 5.3 Selected files list
- If `files.length === 0`, show "No files selected." in `text-sm text-muted-foreground`.
- Otherwise show "N files selected" followed by a `<ul>`. Each row uses `flex items-center gap-3 rounded-xl border p-2` and contains:
  - the `FileText` icon in `text-emerald-600`
  - the name: `truncate text-sm font-medium` inside a `min-w-0 flex-1` wrapper
  - the size in `text-xs text-muted-foreground` (KB below 1 MB, otherwise MB, 1 decimal)
  - a remove button: `type="button"`, `X` icon, `aria-label={\`Remove ${file.name}\`}`, `rounded-lg p-1 hover:bg-muted`. It removes that file by index, then calls `clearUploadError()`.
- Use `` `${f.name}-${f.size}-${f.lastModified}` `` as the key.

### 5.4 Submit and upload error
- Use `Button` from `@/components/ui/button` with `type="submit"`, the same way `ChatInput.tsx` does, and `className="h-10 rounded-xl bg-emerald-600 px-4 text-white hover:bg-emerald-700"`.
- `disabled={!diseaseEnum || files.length === 0 || busy}`.
- Label text by phase:
  - `"uploading"`: `Loader2 animate-spin` icon plus "Uploading…"
  - `"polling"`: `Loader2 animate-spin` icon plus "Processing…"
  - any other phase: "Upload"
- The submit handler calls `upload(files, diseaseEnum, { onSuccess: resetFields })`. The form resets only when the **job** succeeds.
- Submitting while the phase is terminal (`success`, `failed` or `timeout`) is allowed. It starts a new job and replaces the panel.
- When `uploadError` is set, show `role="alert"` with `rounded-xl border border-red-500 bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300` and the text `Upload failed: ${uploadError}`. Selections are kept.
- When `job !== null`, render `<JobStatusPanel phase={phase} job={job} jobError={jobError} onUploadMore={() => { reset(); resetFields(); }} />` below the submit button.

## 6. Component: `src/components/ingest/JobStatusPanel.tsx`
No directive is needed, because it is imported only by a client component. It is purely presentational.
```ts
interface JobStatusPanelProps {
    phase: IngestPhase; job: IngestJob; jobError: string | null; onUploadMore: () => void;
}
```
- Container: `rounded-xl border p-4 space-y-3` with `role="status"` and `aria-live="polite"`.
- Header row: "Job" followed by `job.job_id` in `font-mono text-sm`, plus a badge (`rounded-full px-2 py-0.5 text-xs font-medium`). The badge depends on the phase:
  - `polling` with `job.status` equal to `queued` (case-insensitive): "Queued", `bg-muted text-muted-foreground`
  - `polling` with any other status: "Processing", with a small `Loader2 animate-spin` icon, `bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300`
  - `success`: "Success", `bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300`
  - `failed`: "Failed", `bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300`
  - `timeout`: "Still processing", using the amber styles
- Show the raw `job.status` in `text-xs text-muted-foreground`, for example "Server status: SUCCESS".
- Files: a `<ul>` of `job.files` (strings), each with a `FileText` icon and `truncate text-sm`.
- Outcome line:
  - `success`: `Ingested ${job.chunks} chunks.` in emerald text
  - `failed`: `jobError` in `text-red-700 dark:text-red-300`
  - `timeout`: `Still processing after 5 minutes. Check back later using job ID ${job.job_id}.`
- Show an "Upload more" button (`Button`, variant `outline`, `type="button"`) only when the phase is `success`, `failed` or `timeout`. It calls `onUploadMore`.

## 7. Page: `src/app/ingest/page.tsx`
- A Server Component with no `"use client"`. Per `node_modules/next/dist/docs/app/api-reference/directives/use-client.md`, only the client entry (`IngestForm.tsx`) needs the directive. `IngestForm` takes no props.
```tsx
<main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
  <section className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
    <h1 className="text-2xl font-bold tracking-tight">Ingest documents</h1>
    <p className="mt-2 text-muted-foreground">Upload PDF files to add them to a disease's knowledge base.</p>
    <div className="mt-8"><IngestForm /></div>
  </section>
</main>
```
(The heading typography copies `src/app/about/page.tsx`.)

## 8. Header: `src/components/Header.tsx`
Add `<Link href="/ingest" className="hover:underline">Ingest</Link>` between the Chat and About links.

## 9. Edge cases the implementation must handle
- Mixed PDF and non-PDF selection: only the PDFs are added, and the skipped names are shown.
- `.PDF` uppercase, or an empty `file.type`: accepted by extension.
- Duplicate selection is skipped. Re-selecting a file after removing it works.
- Double submit is blocked by the disabled button and by the guard in the hook.
- The upload POST returns non-2xx or a network error: show `uploadError`, keep the selections, show no panel.
- The upload response is already terminal (for example status `SUCCESS`): settle immediately with no polling.
- The upload response, or any poll, has a non-null `error`: failed, showing `job.error`.
- Status casing differs (`queued` vs `QUEUED` vs `Success`): classify case-insensitively.
- A poll fails 1 or 2 times in a row, then succeeds: keep polling and show no error.
- Polls fail 3 times in a row: failed, with "Could not check job status: …".
- The job is still pending at 5 minutes: timeout state, no more requests, job_id shown.
- The user navigates away during polling: the timer is cleared, and late responses neither set state nor schedule more polls.
- "Upload more" or a new upload while an old poll is in flight: the old result is ignored.

## 10. Out of scope
Per-file progress, drag-and-drop, auth, size or count limits, job history or a list of past jobs, resuming polling after a reload, toasts, and new dependencies.

## 11. Acceptance criteria
1. The header shows Home, Chat, Ingest, About. "Ingest" navigates to `/ingest`.
2. `/ingest` shows the heading, the disease select (placeholder plus one option per entry in `Diseases`), "Choose PDF files", "No files selected.", and a disabled Upload button. No job panel is shown.
3. Upload is enabled only when a disease and at least one file are selected.
4. The file dialog filters to PDFs and allows multiple selection. Selecting `a.pdf, b.png` adds only `a.pdf` and shows "Only PDF files are allowed. Skipped: b.png".
5. Each listed file shows its name and size and has a working remove button. Removing all files disables Upload.
6. Submitting sends one `POST {NEXT_PUBLIC_API_URL}/ingest/upload` with a browser-set `multipart/form-data; boundary=...`, one `files` part per file, and `disease_type` equal to the disease `enum`.
7. After a `queued` response, the panel shows the job_id, a "Queued" badge and the files returned. `POST {BASE}/ingest/jobs/{job_id}` requests with no body follow about every 2 s, and they never overlap.
8. While uploading or polling, the select, the picker, the remove buttons and submit are disabled, and the button shows a spinner ("Uploading…" or "Processing…").
9. When a poll returns `status: "SUCCESS"` with `error: null`: polling stops, the badge reads "Success", "Ingested N chunks." is shown, the form resets (no files, disease back to the placeholder), and "Upload more" appears.
10. When a poll returns `status` `FAILURE`/`FAILED`/`ERROR` (any case) or a non-null `error`: polling stops, the badge reads "Failed", the error text is shown (or "Job ended with status X"), the selections are kept, and "Upload more" appears.
11. With 1 or 2 consecutive poll errors followed by a successful poll, polling continues with no error shown. With 3 consecutive poll errors, polling stops and the panel shows "Failed" with "Could not check job status: …".
12. A job still pending after 5 minutes stops polling and shows "Still processing" with the job_id and the check-back message. You can test this by temporarily lowering `POLL_TIMEOUT_MS`.
13. Navigating away from `/ingest` during polling stops all further `/ingest/jobs/...` requests (check the Network tab), and no React state-update warnings appear.
14. "Upload more" clears the panel, the files and the disease. A non-2xx upload POST shows "Upload failed: Request failed (status)" with no panel and the selections kept.
15. Light and dark mode both look correct. A long file list scrolls the page and the header stays in place.
16. `npm run lint` and `tsc --noEmit` (or `next build`) pass with no new errors.
