# Synchronization and external integrations

Part of the [architecture](README.md). Section numbers are global across the architecture files, so references such as [§6.3](moderation.md#63-transitions) stay stable.

---

## 11. Synchronization

### 11.1 Post sync (`syncPosts`)

Adapter interface (`src/sync/posts/types.ts`):

```ts
interface PostSourceAdapter {
  type: Source['type']
  fetchItems(source: Source, ctx: { fetch: typeof fetch; knownExternalIds: Set<string>; logger: Logger }): Promise<{ items: NormalizedPost[]; skipped: number }>
}
interface NormalizedPost {
  externalId: string; title: string; slug: string; url: string; date: string
  author?: string; summary?: string; tags: string[]; image?: { url: string; alt?: string }
}
```

Adapters are registered by source type in `src/sync/posts/adapters/index.ts`; `ctx.fetch` is injectable for tests. Each request has its own 30 s timeout.

`payload-rest` adapter (`src/sync/posts/adapters/payloadRest.ts`):

- Request: `GET {endpoint}?depth=1&sort=-publishedOn&limit=50&page={n}&where[_status][equals]=published` (verified 2026-10-09 against `https://payloadcms.com/api/posts`: 119 published docs, `docs[]`, `hasNextPage`, `nextPage`). Validated with `zod` (unknown keys ignored).
- Pagination: continue while `hasNextPage` and the page contained at least one externalId not yet imported; first run imports everything (≈3 pages), at most 20 pages per run. Consequence: edits to older posts are only picked up when they are on a page that also has a new post (accepted; [ADR-031](../decisions/0031-sync-implementation-details.md)).
- Items failing validation are skipped with a warning (counted in `skipped`), not failing the source.
- Item filtering (verified on live data): skip items whose `publishedOn` is in the future (a placeholder post `slug: "draft"` dated 2038 exists) and items without `category` (no public page, 404); skipped items are counted.

| Payload blog field | Collection field | Transformation |
|---|---|---|
| `id` | `posts.externalId` | as is |
| `title` | `posts.title` | trim |
| `slug` | `posts.slug` | `{slugify(source.name)}-{slug}`, set on create only |
| `category.slug` + `slug` | `posts.url` | `https://payloadcms.com/posts/{category.slug}/{slug}` — **verified**: `/posts/releases/…`, `/posts/guides/…`, `/posts/blog/…` return 200; `/posts/blog/{release slug}` returns 404. Base URL = origin of `source.siteUrl`. |
| `publishedOn` | `posts.date` | ISO date |
| `authors[].firstName` + `lastName` | `posts.author` | `"First Last"`, joined with `, `; guest posts (`authorType: 'guest'`, empty `authors`) use `guestAuthor` |
| `excerpt` (Lexical JSON; Slate array on old posts) | `posts.summary` | Lexical: `convertLexicalToPlaintext` from `@payloadcms/richtext-lexical/plaintext`; Slate: concatenated `text` nodes; whitespace-collapsed, max 500 chars (`…` when cut) |
| `category.name` | `posts.tags` | `[name]` |
| `image`, else `thumbnail`, else `meta.image` (`url`, `alt`) | `posts.image` → `post-media` | download once (see below); `alt` fallback = title. Video posts (`featuredMedia: 'videoUrl'`) have no `image`, only `thumbnail`. |
| – | `posts.source`, `origin = imported`, `_status = published`, `moderation.status = published` | |

Images: look up `post-media` by `originalUrl`; if missing, `fetch` the URL (timeout 15 s, max 10 MB, `content-type: image/*`), create `post-media` with `file: { data, mimetype, name, size }` (stored in S3 by `storage-s3`). Any failure → log + post imported without image, or keeps its previous image on update (`stats.imageFailures++`).

Upsert: find post by `url`; create when missing; update only when a mapped field changed (idempotent: no new version on unchanged data). Per-item `try/catch`; source status `success` (no failures), `partial` (some failed), `failed` (fetch error); `lastSyncedAt`, `lastSyncError`, `lastSyncStats` updated on the source.

### 11.2 Project sync (`syncProjects`)

All calls use `@octokit/rest` with `GITHUB_TOKEN`, `@octokit/plugin-throttling` + `@octokit/plugin-retry` (rate limits) — validated with `zod`.

1. **Search**: three queries, `topic:payload-plugin fork:true`, `topic:payload-build fork:true`, `topic:payload-example fork:true` (`GET /search/repositories?q=…&sort=updated&per_page=100&page=n`, `octokit.paginate`). A repository found under more than one topic is stored once; type priority is `plugin` > `build` > `example`. A winning `payload-example` topic stores `type: example`. GitHub returns at most 1,000 results per search; no date slicing in v1 (T4). If any search has `total_count > 1000` or `incomplete_results`, or any search fails, the run imports what it got, **skips hiding** (step 5), logs a warning and records `partial` in the job summary so the cap is noticed before it matters.
2. **Filter**: keep `fork == false`, or `fork == true && stargazers_count > 2`.
3. **npm enrichment** for each kept repo (concurrency 4 via `p-limit`):
   - `GET /repos/{owner}/{repo}/contents/package.json` (root only). Missing file, invalid JSON, `private: true`, missing `name`, or `workspaces` present with no publishable root package → npm fields empty (monorepo case).
   - `GET https://registry.npmjs.org/{name}` → `dist-tags.latest`, `time[latest]` (`npmLatestVersion`, `npmLastPublishedAt`). 404 → npm fields empty.
   - `GET https://api.npmjs.org/downloads/point/last-week/{name}` → `downloads` (`npmWeeklyDownloads`).
   - npm calls run at concurrency 2 and retry HTTP 429/5xx up to 4 times (`Retry-After`, else 1, 2, 4, 8 s). The downloads API rate-limits bursts (verified 2026-10-12: without retries 202 of 301 repositories failed on a 429, with them ~6 download lookups per full run); when downloads stay unavailable the project keeps its stored count and the run counts `npmFailures` (status `partial`). Registry errors still fail that repository.
   - Optimization: when `pushed_at` is unchanged and `lastSyncedAt` is < 12 h old, skip the `package.json` and npm calls and keep the stored npm fields; only the GitHub counters are written and `lastSyncedAt` is not bumped (so the daily run always refreshes, while a manual rerun the same day is cheap). `lastSyncedAt` alone never creates a new version (`payload.db.updateOne`).
4. **Upsert by `fullName`** (lower-case). Existing manual project with the same `fullName` → update only sync-owned fields, keep `origin`, `createdBy`, `type` and user fields. Existing imported → update all mapped fields including `type`; un-hide. New imported rows get `type` from the winning topic. Imported `description` falls back to `full_name` when GitHub has none (the field is required); `homepage` is kept only when it is an absolute http(s) URL (GitHub often returns `''`).
5. **Hide**: imported projects not in the combined result set (and not failed to fetch) → `hidden: true` (never deleted). Skip hiding if any of the three searches was incomplete (error, `incomplete_results`, or over the 1,000-result cap) to avoid mass-hiding.
6. **Manual projects** not in the search: refresh GitHub data via `GET /repos/{owner}/{repo}` when `repositoryUrl` is on GitHub (404 → keep data, log); refresh npm data when `npmPackage` is set. Never hidden. Keep `type`.
7. Log one summary line `{created, updated, unchanged, hidden, unhidden, skipped, failed, npmFailures, manualRefreshed, manualMissing, incomplete, searchTotal, status}`; metrics per result (M6). Status: `failed` when every search failed, `partial` when an item failed, a download count could not be refreshed or a search was incomplete, else `success`.

| GitHub / npm field | Project field |
|---|---|
| `name` | `name` (imported only) |
| `full_name` | `fullName` (lower-cased) |
| `description` | `description` (imported only) |
| `html_url` | `repositoryUrl` (imported only) |
| `homepage` | `homepage` (imported only) |
| `owner.avatar_url` | `ownerAvatarUrl` |
| `owner.login` | `ownerLogin` (lower-cased) |
| `owner.type` | `ownerType` (`Organization` \| `User`) |
| `topics` | `topics` |
| `stargazers_count` | `stars` |
| `forks_count` | `forks` |
| `fork` | `isFork` |
| `license.spdx_id` | `license` (`NOASSERTION` → empty) |
| `archived` | `archived` |
| `created_at` | `githubCreatedAt` |
| `pushed_at` | `lastPushedAt` |
| winning topic | `type` (imported only) |
| `package.json` `name` | `npmPackage` (imported only; manual keeps user value) |
| registry `dist-tags.latest` | `npmLatestVersion` |
| registry `time[latest]` | `npmLastPublishedAt` |
| downloads API `downloads` | `npmWeeklyDownloads` |

### 11.5 Contributor sync (`syncContributors`) ([ADR-035](../decisions/0035-contribution-rating.md))

Daily at 04:00 UTC on the `sync` queue. Builds the repository set from published non-fork projects of every type plus `payloadcms/payload` (core). Upserts portal organizations for GitHub Organization owners of those projects ([ADR-044](../decisions/0044-github-organization-sync.md)); personal GitHub accounts are skipped. Missing project `ownerType` is filled with `GET /repos/{owner}/{repo}`. Batched GraphQL fingerprints (50 aliases/query); only changed repositories fetch REST `stats/contributors` and GraphQL merged PRs (incremental via `search merged:>=`, full every 30 days or `{ full: true }`). PR and review authors are GitHub `Actor`s: the queries select `login` and `avatarUrl` on the interface and `databaseId` through inline fragments on `User`, `Bot`, `Organization` and `Mannequin`. Stores weekly buckets; recomputes period windows, contributor organization links and organization ratings every run.

### 11.3 Sync writes and drafts

- Create: `payload.create({ draft: false, _status: 'published', context: { system: true } })`.
- Update when the latest version **is** the published one: `payload.update({ draft: false })` with only the changed sync-owned fields.
- Update when a manual project has a newer **draft** (pending/rejected edit): a normal update would publish the user's draft. Instead: refresh the published main document's sync-owned fields with `payload.db.updateOne` (no hooks/new version) and the draft with `payload.update({ draft: true })` (status unchanged via `context.system`). [ADR-012](../decisions/0012-sync-updates-with-pending-drafts.md).
- The same rule applies to imported posts and projects (`src/sync/write.ts`, `updateSyncedEntry`), e.g. an imported project that a moderator edited as a draft or unpublished.

### 11.4 Triggers, retries and admin buttons

- Schedules and queues: [§9](operations.md#9-jobs-payload-jobs-queue). Code: `src/jobs/syncPosts.ts`, `src/jobs/syncProjects.ts`.
- Job failure (so Payload retries, up to 2 times): `syncPosts` throws only when **every** processed source failed; `syncProjects` throws when the GitHub search failed. Partial results are recorded and do not retry. Both steps are idempotent, so a retry repeats only the missing work.
- `POST /api/sync/:task` (`src/sync/endpoint.ts`, `task ∈ posts | projects | contributors`): an unfinished job that is **processing** returns `202 { alreadyQueued: true, jobId }`. Any other unfinished job (queued, waiting for a retry, or scheduled for later) is made runnable now (`waitUntil` cleared, `meta.trigger = manual`) and returns `202 { alreadyQueued: false, jobId }` ([ADR-040](../decisions/0040-immediate-sync-and-status.md)). Otherwise a new job is queued with `meta: { trigger: 'manual' }`. Body for `posts`: optional `{ sourceId }`; for `contributors`: optional `{ full: true }`. When `JOBS_AUTORUN` is on, the handler starts that job with `runByID` after the response, starts the job runner if a website request initialized Payload without its cron, and releases a job left `processing` when it has not heartbeated for five minutes. Runner startup releases every `processing` job this process is not heartbeating; while the runner stays up, a 30-second check releases jobs whose heartbeat is older than five minutes ([§9](operations.md#9-jobs-payload-jobs-queue)).
- Admin "Sync now" buttons (`src/sync/components/`): Post Sources list (posts), Projects list (projects), Contributors list, and `/admin/sync`, rendered only for admins; they call the endpoint and show a toast. Each run is stored in `sync-runs`.

---

## 19. External integrations (exact endpoints)

| Integration | Endpoint | Auth | Used by |
|---|---|---|---|
| Payload blog | `GET https://payloadcms.com/api/posts?depth=1&sort=-publishedOn&limit=50&page=N&where[_status][equals]=published` | none | syncPosts |
| Blog images | `image.url` (currently `*.public.blob.vercel-storage.com`) | none | syncPosts |
| GitHub search | `GET https://api.github.com/search/repositories?q=topic:payload-plugin+fork:true&per_page=100&page=N` (same for `payload-build` and `payload-example`) | `GITHUB_TOKEN` | syncProjects |
| GitHub repo | `GET https://api.github.com/repos/{owner}/{repo}` | `GITHUB_TOKEN` | syncProjects (manual) |
| GitHub contents | `GET https://api.github.com/repos/{owner}/{repo}/contents/package.json` | `GITHUB_TOKEN` | syncProjects |
| npm registry | `GET https://registry.npmjs.org/{name}` (abbreviated metadata not used: needs `time`) | none | syncProjects |
| npm downloads | `GET https://api.npmjs.org/downloads/point/last-week/{name}` | none | syncProjects |
| GitHub OAuth | `https://github.com/login/oauth/authorize`, `…/access_token`, `GET https://api.github.com/user`, `GET https://api.github.com/user/emails` | client ID/secret | auth |
| Google OAuth | `https://accounts.google.com/o/oauth2/v2/auth`, `https://oauth2.googleapis.com/token`, `GET https://openidconnect.googleapis.com/v1/userinfo` | client ID/secret | auth |
| SMTP | `SMTP_HOST:SMTP_PORT` | optional user/pass | email |
| S3 | `S3_ENDPOINT` (S3 API), `S3_PUBLIC_URL` (reads) | access key | storage |
| OTLP | `OTEL_EXPORTER_OTLP_ENDPOINT` (`/v1/traces`, `/v1/metrics`, `/v1/logs`) | `OTEL_EXPORTER_OTLP_HEADERS` | observability |
| GA4 | `https://www.googletagmanager.com/gtag/js?id=…` | – | browser, after consent |
