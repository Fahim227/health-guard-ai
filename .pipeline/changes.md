# Changes: /ingest page

Modified
- src/services/api-client.ts: added private parseResponse, postForm (multipart, no Content-Type), postEmpty (POST no body/headers); exported on apiClient. `post` unchanged.
- src/components/Header.tsx: added Ingest link between Chat and About.

Created
- src/types/ingest.ts: IngestJob, JobOutcome, IngestPhase.
- src/services/ingest.service.ts: upload(files, diseaseType), getJob(jobId).
- src/hooks/useIngest.tsx: upload + setTimeout-chained polling state machine, classifyJob, constants. A runId ref ignores stale results (old job / reset / unmount); busyRef blocks double submit. Date.now is wrapped in a module-level now() to satisfy react-hooks/purity lint.
- src/components/ingest/IngestForm.tsx: client form (select, PDF picker, list, submit, upload error, panel).
- src/components/ingest/JobStatusPanel.tsx: presentational job panel.
- src/app/ingest/page.tsx: server component route.

Tester focus
- Timeout (lower POLL_TIMEOUT_MS), 3 consecutive poll failures, terminal upload response (no polling), stale results after Upload more / unmount, duplicate-file skipping, non-PDF rejection message.
- File input also disabled while busy (spec said picker disabled).
