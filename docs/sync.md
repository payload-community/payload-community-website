# Synchronization guide

The portal imports community content from three places:

- **Posts** from the sources listed under *Synchronization → Post Sources* (today the Payload blog), every 6 hours.
- **Projects** from GitHub repositories with the `payload-plugin`, `payload-build` or `payload-example` topic (stored as plugin, build or example), enriched with npm data, daily at 03:00 UTC.
- **Contributors** from those project repositories plus `payloadcms/payload`, daily at 04:00 UTC ([ADR-035](../spec/decisions/0035-contribution-rating.md)). The same run creates portal organizations for GitHub Organization owners of published projects and ranks those organizations by contributions to their project repositories ([ADR-044](../spec/decisions/0044-github-organization-sync.md)).

All three run as background jobs on the `sync` queue. The design is in [spec §11](../spec/architecture/sync.md).

## Running a sync now

- **Admin panel**: *Sync now* on the Post Sources list (posts), the Projects list (projects), the Contributors list, or *Synchronization → Sync*. Only admins see the button. The job runs within a few seconds, including when the next cron slot is already queued for later. Reload the list or open `/admin/sync` to see the results.
- **HTTP**, e.g. from a script or a CronJob:

  ```bash
  curl -X POST https://<site>/api/sync/posts -H "Authorization: Bearer $CRON_SECRET"
  curl -X POST https://<site>/api/sync/projects -H "Authorization: Bearer $CRON_SECRET"
  curl -X POST https://<site>/api/sync/contributors -H "Authorization: Bearer $CRON_SECRET"
  # Force a full contributor refetch:
  curl -X POST https://<site>/api/sync/contributors -H "Authorization: Bearer $CRON_SECRET" \
    -H 'Content-Type: application/json' -d '{"full":true}'
  # One source only:
  curl -X POST https://<site>/api/sync/posts -H "Authorization: Bearer $CRON_SECRET" \
    -H 'Content-Type: application/json' -d '{"sourceId":"<source id>"}'
  ```

  The response is `202` with the `jobId`. If that kind of sync is already **processing** and still heartbeating, nothing new is started and the response has `"alreadyQueued": true`. A job that is only queued, waiting for a retry, or waiting for the next cron time is pulled forward and the response has `"alreadyQueued": false`. A job left processing after the runner stopped is released on runner startup, or within about five minutes if the runner stays up, and can then be started again.
- **Locally**: queued jobs run inside `pnpm dev` every 2 seconds. Without the dev server, `pnpm payload jobs:run --queue sync` runs them once.
- **History**: `/admin/sync` lists current state, last runs and `sync-runs` history.

## Reading the results

- Each source shows *Last synchronization*: time, status (`success`, `partial`, `failed`), the last error and counters (created, updated, unchanged, skipped, image failures).
- Every run logs one line, `job syncPosts: finished`, `job syncProjects: finished` or `job syncContributors: finished`, with the counters. Each run is also stored in **Sync runs** (`/admin/collections/sync-runs` and `/admin/sync`). Successful jobs are deleted from `payload-jobs`.
- A job is retried twice when the whole run failed: every source failed, or the GitHub search failed. Partial failures are not retried; the next scheduled run repeats the missing work.

## What the sync changes

- Imported posts and projects are published directly and marked *Imported*; only admins can edit them. Entries a moderator unpublished stay unpublished.
- Projects that disappear from all three GitHub topic searches are hidden, never deleted. They reappear when the repository comes back. Hiding is skipped when any search is incomplete (more than 1,000 results, or a failed query).
- Projects added by users keep their name, description, type and links; the sync only refreshes stars, license, npm version and downloads. A pending edit stays pending.
- Contributor sync creates an organization for each GitHub Organization that owns a published project. Personal GitHub accounts are not turned into organizations. An existing organization with the same GitHub login is kept; its name and description are not overwritten.
- Post images are downloaded once into *Post media*; a failed download does not block the post.

## Troubleshooting

| Symptom | Check |
|---|---|
| `syncProjects` failed with a rate-limit or 401 error | `GITHUB_TOKEN` is set and valid; without it GitHub allows only 10 searches per minute. |
| Project sync is `partial` with `incomplete: true` | A topic search has more than 1,000 repositories; see T4 in [`spec/open-questions.md`](../spec/open-questions.md). |
| A source is `failed` with `HTTP 4xx/5xx` | The source's `endpoint` URL; open it in a browser with `?limit=1`. |
| Posts have no images | `S3_*` settings and the job log line `sync posts: image download failed`. |
| A manual rerun did not update npm downloads | Expected within 12 hours of the last full refresh unless the repository was pushed. |
| Project sync is `partial` with `npmFailures` > 0 | npm rate-limited some download lookups even after retries; those projects keep their previous count until the next run. A handful per run is normal. |
| Contributor sync is `partial` with `statsPending` | GitHub is still computing `stats/contributors` (HTTP 202). The old fingerprint is kept so the next run retries. |
| Contributor sync failed with `Every changed repository failed` | Open a failed row under *Synchronization → Contribution repositories* and read *Last sync error*. |
| A sync stays `running` with no finished time | The handler heartbeats every 15 seconds. After a crash, runner startup releases the lock; if the process stays up, recovery releases it after five minutes without a heartbeat. **Sync now** also releases a stale lock. |
| Contributor sync uses many GitHub requests | Pass `{ "full": true }` only when needed. Normal runs batch fingerprints (~7 queries) and fetch only changed repositories. |

## Contributor sync

- Scans published, non-hidden, non-fork projects of every type plus `payloadcms/payload` (core scope, separate ranking).
- Fingerprint change detection: default-branch head OID + merged PR count. Unchanged repositories only have their period windows recomputed from stored weekly buckets.
- Score: commits ×1 + merged PRs authored ×5 + reviews on others' merged PRs ×2. Periods: last week, month, 3 months, year, all time.
- Admins can hide a contributor (GDPR opt-out) under *Synchronization → Contributors*.
