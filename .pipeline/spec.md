# Spec: `/ingest` page for uploading PDFs per disease

## OPEN QUESTIONS (defaults below apply unless the user overrides them)
1. **Response shape of `POST /ingest/upload` is unknown.** Default: treat it as `IngestUploadResponse = { message?: string } & Record<string, unknown>`. If `message` is a non-empty string, show it in the success banner. If not, show a fixed success text. The body may be empty, so the client must not crash on an empty 2xx body (see 2.2).
2. **What "reset after success" covers.** Default: clear the selected files AND the disease (the form returns to its initial state). The other option is to keep the disease selected so the user can upload more for it. That is a one-line change.
3. **Limits on file size or count.** None are known. Default: no client-side limit.
4. **Is the backend path `/ingest/upload` relative to `NEXT_PUBLIC_API_URL`, the same base the chat's `/ask` uses?** Default: yes.

---

## 1. Files

| Action | Path | Responsibility |
|---|---|---|
| MODIFY | `src/services/api-client.ts` | Add a `postForm<T>` helper for multipart requests. Export it on `apiClient`. |
| CREATE | `src/services/ingest.service.ts` | `ingestService.upload(files, diseaseType)`: builds the FormData and calls `apiClient.postForm`. |
| CREATE | `src/types/ingest.ts` | `IngestUploadResponse` type. |
| CREATE | `src/hooks/useIngest.tsx` | Upload state: `isUploading`, `error`, `successMessage`, `upload()`, `reset` helpers. |
| CREATE | `src/components/ingest/IngestForm.tsx` | `"use client"` form: disease select, PDF picker, file list, submit, status messages. |
| CREATE | `src/app/ingest/page.tsx` | Route `/ingest`. A Server Component (no directive) that renders the page heading and `<IngestForm />`. |
| MODIFY | `src/components/Header.tsx` | Add an `Ingest` nav link. |

Do not touch any other files.

## 2. Service layer

### 2.1 Pattern to follow
Copy from `src/services/api-client.ts` (`post`) and `src/services/chat.service.ts`. The base URL is `process.env.NEXT_PUBLIC_API_URL`, already held in the module-level `BASE_URL` constant in `api-client.ts`. Reuse that constant.

### 2.2 `api-client.ts`: add `postForm`
```ts
async function postForm<T>(path: string, formData: FormData): Promise<T>
export const apiClient = { post, postForm };
```
- `fetch(\`${BASE_URL}${path}\`, { method: "POST", body: formData })`.
- **Do NOT set any `Content-Type` header.** The browser must set `multipart/form-data; boundary=...` itself.
- When `!res.ok`, throw `new Error(\`Request failed (${res.status})\`)`. This is the same message format as `post`.
- On success, read `await res.text()` and return `(text ? JSON.parse(text) : {}) as T`. This keeps an empty 2xx body from throwing.
- Leave the existing `post` unchanged.

### 2.3 `src/types/ingest.ts`
```ts
export type IngestUploadResponse = { message?: string } & Record<string, unknown>;
```

### 2.4 `src/services/ingest.service.ts`
```ts
import { apiClient } from "./api-client";
import type { IngestUploadResponse } from "@/types/ingest";

export const ingestService = {
    upload(files: File[], diseaseType: string): Promise<IngestUploadResponse>
};
```
Build the FormData exactly like this:
```ts
const formData = new FormData();
files.forEach((file) => formData.append("files", file, file.name)); // one "files" entry per file
formData.append("disease_type", diseaseType);
return apiClient.postForm<IngestUploadResponse>("/ingest/upload", formData);
```
`diseaseType` is the selected `Disease.enum` from `src/data/DiseaseType.ts`, for example `"dengue"` or `"diabetes"`. The chat sends this same value.

## 3. Hook: `src/hooks/useIngest.tsx`
Follow the structure of `src/hooks/useChat.tsx`: `useState`, try/catch/finally, and the error message taken from `Error.message`.
```ts
export function useIngest(): {
    isUploading: boolean;
    error: string | null;
    successMessage: string | null;
    upload: (files: File[], diseaseType: string) => Promise<boolean>; // true on success
    clearStatus: () => void; // sets error and successMessage to null
}
```
`upload` behavior:
- If `isUploading` is true, or `files.length === 0`, or `diseaseType` is empty, return `false` and do nothing else.
- Before the request, set `isUploading = true`, `error = null`, and `successMessage = null`.
- On success, set `successMessage` to the response `message` if it is a non-empty string. Otherwise use `` `Uploaded ${files.length} file(s) successfully.` ``. Return `true`.
- On failure, set `error` to `err instanceof Error ? err.message : "Failed to upload files"` and return `false`.
- In `finally`, set `isUploading = false`.

## 4. Component: `src/components/ingest/IngestForm.tsx`
- Put `"use client"` on the first line. Export a default `IngestForm` with no props.
- Local state: `diseaseEnum: string` (initially `""`), `files: File[]` (initially `[]`), `rejected: string[]` (names of rejected non-PDF files, initially `[]`).
- Use `useIngest()`. Use a `useRef<HTMLInputElement>` for the file input.
- Wrap everything in a `<form onSubmit>` with `e.preventDefault()`. This follows `src/components/chat/ChatInput.tsx`.

### 4.1 Disease select (required)
- A native `<select>` with a visible `<label>` "Disease". Options:
  - `<option value="" disabled>Select a disease</option>`
  - one `<option value={d.enum}>{d.name}</option>` for each item in `Diseases` from `@/data/DiseaseType`
- Style it like the search input in `src/components/disease/DiseaseSidebar.tsx`: `h-11 w-full rounded-xl bg-muted px-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500`.
- Disable it while `isUploading`.
- On change, call `clearStatus()`.

### 4.2 PDF picker
- A native `<input type="file" multiple accept="application/pdf,.pdf">`, visually hidden (`className="sr-only"`) and given an `id`.
- Trigger it with a visible `<label htmlFor=...>` styled as an outline button with the lucide `FileUp` (or `Upload`) icon and the text "Choose PDF files". Classes: `rounded-xl border px-4 py-2 text-sm hover:bg-muted cursor-pointer`. When uploading, add `pointer-events-none opacity-50` and disable the input.
- `onChange`:
  1. Take `Array.from(e.target.files ?? [])`.
  2. A file is a PDF if `file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")`. Accepted PDFs are appended to the existing `files`. Selecting again **adds** files and does not replace the list.
  3. Skip duplicates. A file is a duplicate if it has the same `name`, `size`, and `lastModified` as a file already in the list.
  4. Set `rejected` to the names of the non-PDF files from this selection. Use an empty array if there are none.
  5. Reset `e.target.value = ""` so the same file can be chosen again after it is removed.
  6. Call `clearStatus()`.
- When `rejected.length > 0`, show an inline warning: `Only PDF files are allowed. Skipped: a.docx, b.png`. Use amber or red small text that works in dark mode, for example `text-sm text-amber-600 dark:text-amber-400`.
- Drag-and-drop is out of scope.

### 4.3 Selected files list
- If `files.length === 0`, show `text-sm text-muted-foreground` with the text "No files selected."
- Otherwise show a `<ul>` with one row per file. Rows are `flex items-center gap-3 rounded-xl border p-2`. Each row has:
  - the lucide `FileText` icon in emerald (`text-emerald-600`)
  - the file name (`truncate text-sm font-medium`, inside a `min-w-0 flex-1` wrapper)
  - the size in `text-xs text-muted-foreground`, formatted as KB below 1 MB and MB otherwise, with 1 decimal place
  - a remove button: `type="button"`, lucide `X` icon, `aria-label={\`Remove ${file.name}\`}`, `hover:bg-muted rounded-lg p-1`, disabled while uploading. Clicking it removes that file only (match by index), then calls `clearStatus()`.
- Show the count above the list, for example "2 files selected".
- Use `` `${f.name}-${f.size}-${f.lastModified}` `` as the React key.

### 4.4 Submit
- Use `Button` from `@/components/ui/button` with `type="submit"`, the same way `ChatInput.tsx` does. Add the emerald accent with `className="bg-emerald-600 text-white hover:bg-emerald-700 h-10 rounded-xl px-4"`.
- `disabled={!diseaseEnum || files.length === 0 || isUploading}`.
- Label: "Upload". While uploading, show the lucide `Loader2` icon with `animate-spin` and the text "Uploading…".
- Submit handler: if `await upload(files, diseaseEnum)` returns `true`, reset the form. That means `files = []`, `rejected = []`, `diseaseEnum = ""` (see OPEN QUESTION 2), and the file input's value is cleared. **Do not** clear `successMessage` as part of this reset.
- On failure, keep `files` and `diseaseEnum` so the user can retry.

### 4.5 Status messages (below the submit button)
- Success: `role="status"`, `rounded-xl border border-emerald-500 bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300`, showing `successMessage`.
- Error: `role="alert"`, `rounded-xl border border-red-500 bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300`, showing `Upload failed: ${error}`.
- Both are cleared by `clearStatus()`, which runs on any later change to the disease or the files, and at the start of the next upload.

## 5. Page: `src/app/ingest/page.tsx`
- A Server Component with no `"use client"`. Per `node_modules/next/dist/docs/app/api-reference/directives/use-client.md`, only the client entry file (`IngestForm.tsx`) needs the directive. `IngestForm` takes no props, so there are no serialization concerns.
- Structure. It fills the space left below the header and scrolls when content is long:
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

## 6. Header: `src/components/Header.tsx`
Add `<Link href="/ingest" className="hover:underline">Ingest</Link>` between the Chat and About links. Make no other changes.

## 7. Edge cases the implementation must handle
- The user selects a mix of PDF and non-PDF files. Only the PDFs are added, and the skipped names are listed in the warning.
- A file has the `.PDF` uppercase extension, or an empty `file.type` (some OSes report this). It is accepted when the name ends in `.pdf`, compared case-insensitively.
- The user selects the same file twice. It is not duplicated.
- The user removes a file and then re-selects it. This works because the input value was reset.
- Double submit. The button is disabled while uploading, and the hook guards against a second call while `isUploading`.
- The backend returns a non-2xx status. The error banner shows `Upload failed: Request failed (<status>)`, and the selections are kept.
- A network failure or CORS rejection (fetch throws a `TypeError`). The error banner shows its message, and the selections are kept.
- The backend returns 2xx with an empty body. This is treated as success and shows the fallback success text.
- `NEXT_PUBLIC_API_URL` is undefined. No special handling beyond what `post` already does. This keeps the existing behavior.

## 8. Out of scope
Per-file progress bars, drag-and-drop, auth, file size or count limits, listing previously ingested documents, toast libraries, and new dependencies.

## 9. Acceptance criteria
1. The header shows the links Home, Chat, Ingest, About. Clicking "Ingest" navigates to `/ingest`.
2. `/ingest` renders the heading, the disease select (with "Select a disease" as the placeholder and one option per entry in `Diseases`), the "Choose PDF files" control, "No files selected.", and a disabled Upload button.
3. Upload stays disabled when only a disease is chosen, and when only files are chosen. It becomes enabled when both are present.
4. The OS file dialog filters to PDFs and allows multiple selection.
5. Selecting `a.pdf, b.png` adds only `a.pdf` and shows "Only PDF files are allowed. Skipped: b.png".
6. Each listed file shows its name and size and has a remove button. Removing a file updates the list and the count. Removing all files disables Upload.
7. Submitting sends exactly one `POST` to `${NEXT_PUBLIC_API_URL}/ingest/upload`. In DevTools, the request `Content-Type` is `multipart/form-data; boundary=...` (set by the browser), and the payload has one `files` part per selected file and one `disease_type` part equal to the selected disease's `enum` (for example `dengue`).
8. During the request, the button shows a spinner and "Uploading…", and the select, the picker, the remove buttons, and Upload are all disabled.
9. On a 2xx response, a green success banner appears and the form resets: no files, and the disease is back to the placeholder.
10. On a non-2xx response or a network error, a red alert banner appears with "Upload failed: …", and the selected disease and files are still there.
11. Changing the disease or the files after a success or error hides the banner.
12. Light and dark mode both look correct, and a long file list makes the page scroll without the header scrolling away.
13. `npm run lint` and `tsc --noEmit` (or `next build`) pass with no new errors.
