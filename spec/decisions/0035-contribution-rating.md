# ADR-035: Contribution rating

- Status: Proposed
- Proposed: 2026-11-25
- Revised: 2026-12-24 — GraphQL merged-PR queries select `databaseId` on concrete `Actor` types (`User`, `Bot`, `Organization`, `Mannequin`).
- Revised: 2026-12-24 — ecosystem scan covers published projects of every type ([ADR-046](0046-projects-collection.md)).

## Context

The portal already syncs project repositories from GitHub ([§11.2](../architecture/sync.md#112-project-sync-syncprojects)). The owner wants a public rating of individual contributors across those repositories, plus a separate page for contributions to `payloadcms/payload` so the core repository does not dominate the ecosystem ranking.

GitHub's `GET /repos/{o}/{r}/stats/contributors` returns weekly commit counts (top 100 by commits) and is free once cached per head commit. Merged pull requests and reviews need GraphQL. A full daily refetch of ~300 repositories would be about 800 requests; most repositories do not change every day.

## Decision

1. **Score** (constants in `src/contributors/score.ts`): commits on the default branch ×1 + merged PRs authored ×5 + reviews on other people's merged PRs ×2. Raw weekly counts are stored so weights can change without a resync.
2. **Scopes**: `ecosystem` = visible, published, non-fork project repositories of every type; `core` = `payloadcms/payload` only. Core is excluded from the main Contributors ranking and from organization ratings, and has its own page `/contributors/core`.
3. **Who is listed**: every GitHub contributor to the scanned repositories (public data). Registered portal members with a matching `githubId` get a Member badge. Bots (`type`/`__typename` Bot, or login ending in `[bot]`) and deleted accounts are dropped. Admins can hide a contributor ([ADR-037](0037-contributor-privacy.md)).
4. **Periods** (`w1`, `m1`, `m3`, `y1`, `all`): each period sums the weekly buckets of every GitHub week (Sunday 00:00 UTC) that overlaps the last N days (N = 7, 30, 91, 365). So a period always covers at least N days and includes the current, unfinished week. Default listing period: last year. Rule lives in `windowStart(period, now)`.
5. **Storage**: `contributors` (profile + denormalized per-scope totals), `contribution-repositories` (fingerprint and sync state per repo), `contributions` (contributor × repository, sparse weekly `{w,c,p,r}` array, window totals). History is kept forever for later charts; repositories that leave the scan set are marked excluded rather than deleting their contributions.
6. **Change detection**: each run batches up to 50 aliased GraphQL `repository(owner, name)` lookups (~7 queries for the set). Fingerprint = default-branch head `oid` + `pullRequests(states: MERGED).totalCount`. Only changed repositories are fetched in detail; unchanged ones keep weekly buckets and only have their windows recomputed from the database.
7. **Detail fetch for a changed repository**: REST `stats/contributors` (replace all commit weeks); GraphQL merged PRs — full history on first sync, when the last full fetch is older than 30 days, or when `{ full: true }` is passed; otherwise incremental via `search` with `merged:>={cutoff}` (cutoff = start of the week before the last successful sync), replacing PR/review counts for weeks from the cutoff onwards. Author `databaseId` is selected on `User`/`Bot`/`Organization`/`Mannequin` because GitHub’s `Actor` interface does not expose it. A pending `202` from stats keeps the old fingerprint so the next run retries.
8. **Schedule**: `syncContributors` on the `sync` queue at `0 4 * * *` (after project sync), 2 retries. Manual `POST /api/sync/contributors` with optional `{ full: true }`.

## Consequences

- Typical daily cost ~10–40 GitHub requests instead of ~800.
- The core repository changes often and is fetched daily, but incrementally.
- `stats/contributors` caps at 100 committers for the core repository; GraphQL still covers everyone's PRs and reviews there.
- Windows move every day; the job always recomputes totals from stored weeks even when no repository changed.
- No new npm libraries (`octokit.graphql`, `p-limit`, `zod` already present).
