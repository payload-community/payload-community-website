# ADR-040: Immediate Sync now, runner poll, and sync-run history

- Status: Proposed
- Proposed: 2026-12-24
- Revised: 2026-12-24 — a queued or retrying job that is not `processing` is started immediately. `alreadyQueued` is reserved for a job that is already processing.
- Revised: 2026-12-24 — a jobs runner releases every `processing` job on startup, then every 30 seconds releases jobs with no heartbeat for five minutes.

## Context

Admin **Sync now** only queued a Payload job. On the Kubernetes dev cluster the button always answered `alreadyQueued`, and the worker did not start a new run. Investigation on 2026-12-24 showed why: Payload keeps the **next** scheduled job in `payload-jobs` with `waitUntil` set to the cron time. [`findOpenJob`](../../src/sync/endpoint.ts) treated that future job as already queued, so a manual trigger never made work runnable. After the scheduled run finished, the following slot was queued immediately and the button stayed blocked.

The original trigger rule in [ADR-031](0031-sync-implementation-details.md) matched that open-job check. [ADR-007](0007-jobs-worker-and-scheduling.md) also assumed a one-minute runner poll, so even a successfully queued job waited up to a minute.

Successful jobs are deleted (`deleteJobOnComplete`), so `payload-jobs` is not a history. Operators need current state and past runs in the admin panel.

## Decision

1. **Sync now runs at the next runner opportunity, not at the planned schedule.** `POST /api/sync/:task` still authenticates an admin or `CRON_SECRET` and still returns `202`.
   - A job is **open** only when it is not completed and not failed with `hasError`.
   - If an open job is **processing**, return `{ alreadyQueued: true, jobId }` and do not start a second run.
   - If an open job is queued, waiting for a retry, or scheduled for later, **make it runnable now**: clear `waitUntil`, set `meta.trigger = 'manual'`, apply the request input, and return `{ alreadyQueued: false, jobId }`. Do not queue a second job.
   - Otherwise queue a new job on the `sync` queue with `meta: { trigger: 'manual' }`.
2. **Start immediately on a process that runs jobs** (`JOBS_AUTORUN !== 'false'`): after the HTTP response, `payload.jobs.runByID`. Web pods in Kubernetes set `JOBS_AUTORUN=false`; the worker runs jobs. Website `getPayload` calls pass `cron: true` so the runner starts even when a public page initializes Payload first. A live sync heartbeats its job every 15 seconds. On runner startup, every `processing` job this process is not heartbeating is released. While the runner stays up, a job with no heartbeat for five minutes is released so Sync now or the cron can start it again.
3. **Runner poll every 2 seconds** (`*/2 * * * * *`) instead of once a minute. Croner `protect: true` still prevents overlapping ticks. Emails leave sooner as well.
4. **History** lives in an admin-only `sync-runs` collection written by the three sync task handlers. Admin view `/admin/sync` shows current state, last run, and history.

Amends [ADR-007](0007-jobs-worker-and-scheduling.md) (manual triggers and poll interval) and the deduplication rule in [ADR-031](0031-sync-implementation-details.md) §7.

## Consequences

- A future cron slot no longer blocks **Sync now**. Pulling the scheduled job forward avoids a duplicate run at the original `waitUntil`.
- The next cron after a pulled-forward run is still computed from `lastScheduledRun`, so the regular schedule continues.
- Job runners wake every 2 seconds. That is more DB polling than once a minute; acceptable for one worker.
- Contributor GraphQL `databaseId` on `Actor` is a separate defect and is not part of this decision.
