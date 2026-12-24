import pLimit from 'p-limit'
import type { Payload } from 'payload'

import { refreshAllContributorOrganizations, relinkUser } from '@/contributors/links'
import { recomputeOrganizationRatings } from '@/contributors/ratings'
import {
  allPeriodTotals,
  avatarUrlFor,
  CORE_REPOSITORY,
  FULL_SYNC_INTERVAL_MS,
  weekStart,
  weekStartIso,
  type WeekCounts,
} from '@/contributors/score'
import type { Contribution, ContributionRepository, Contributor, Project } from '@/payload-types'

import { SYNC_CONTEXT, changedFields } from '../write'
import {
  applyCommitStats,
  applyPullRequestWeeks,
  weeksFromPullRequests,
  type PersonBuckets,
} from './aggregate'
import {
  createContributorGitHubClient,
  type ContributorGitHubClient,
  type RepoFingerprint,
} from './github'
import { organizationIdForProject, syncGitHubOrganizations } from './organizations'
import type { GitHubClient } from '../projects/github'

const CONCURRENCY = 4
const STATS_PENDING_PASSES = 3
const STATS_PENDING_WAIT_MS = 30_000

export type ContributorSyncStats = {
  changed: number
  contributionsDeleted: number
  contributionsWritten: number
  contributorsCreated: number
  contributorsUpdated: number
  fullFetches: number
  githubRequests: number
  incrementalFetches: number
  repos: number
  reposFailed: number
  reposMissing: number
  statsPending: number
  unchanged: number
}

export type ContributorSyncResult = ContributorSyncStats & {
  error?: string
  status: 'failed' | 'partial' | 'success'
}

export type SyncContributorsOptions = {
  full?: boolean
  github?: ContributorGitHubClient
  now?: Date
  /** Injected wait between stats 202 passes (tests set to 0). */
  pendingWaitMs?: number
  projectGithub?: GitHubClient
}

const errorMessage = (err: unknown): string => (err instanceof Error ? err.message : String(err))

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

type RepoTarget = {
  fullName: string
  organizationId: string | null
  projectId: string | null
  scope: 'core' | 'ecosystem'
}

async function buildRepoSet(
  payload: Payload,
  orgIds: Map<string, string>,
): Promise<RepoTarget[]> {
  const { docs } = await payload.find({
    collection: 'projects',
    depth: 0,
    draft: false,
    overrideAccess: true,
    pagination: false,
    where: {
      and: [
        { _status: { equals: 'published' } },
        { hidden: { not_equals: true } },
        { isFork: { not_equals: true } },
        { fullName: { exists: true } },
      ],
    },
  })
  const byName = new Map<string, RepoTarget>()
  for (const project of docs as Project[]) {
    if (!project.fullName) continue
    const fullName = project.fullName.toLowerCase()
    if (fullName === CORE_REPOSITORY) continue
    byName.set(fullName, {
      fullName,
      organizationId: organizationIdForProject(project, orgIds),
      projectId: String(project.id),
      scope: 'ecosystem',
    })
  }
  byName.set(CORE_REPOSITORY, {
    fullName: CORE_REPOSITORY,
    organizationId: null,
    projectId: null,
    scope: 'core',
  })
  return [...byName.values()].sort((a, b) => a.fullName.localeCompare(b.fullName))
}

async function upsertRepoDoc(
  payload: Payload,
  target: RepoTarget,
  existing: ContributionRepository | undefined,
): Promise<ContributionRepository> {
  const data = {
    excluded: false,
    fullName: target.fullName,
    organization: target.organizationId,
    project: target.projectId,
    scope: target.scope,
  }
  if (!existing) {
    return (await payload.create({
      collection: 'contribution-repositories',
      context: SYNC_CONTEXT,
      data,
      depth: 0,
      overrideAccess: true,
    })) as ContributionRepository
  }
  const changes = changedFields(existing, data)
  if (!Object.keys(changes).length) return existing
  return (await payload.update({
    collection: 'contribution-repositories',
    context: SYNC_CONTEXT,
    data: changes,
    depth: 0,
    id: existing.id,
    overrideAccess: true,
  })) as unknown as ContributionRepository
}

function needsFullFetch(repo: ContributionRepository, now: Date, forceFull: boolean): boolean {
  if (forceFull) return true
  if (!repo.lastFullSyncAt) return true
  return now.getTime() - new Date(repo.lastFullSyncAt).getTime() >= FULL_SYNC_INTERVAL_MS
}

function fingerprintChanged(
  repo: ContributionRepository,
  fingerprint: RepoFingerprint,
): boolean {
  if (!repo.lastSyncedAt) return true
  if (fingerprint.missing) return false
  return (
    (repo.headOid ?? null) !== (fingerprint.headOid ?? null) ||
    (repo.mergedPrCount ?? null) !== (fingerprint.mergedPrCount ?? null)
  )
}

/** In-flight creates keyed by githubId so parallel repo fetches do not race on unique githubId. */
const contributorLocks = new Map<string, Promise<Contributor>>()

async function ensureContributor(
  payload: Payload,
  cache: Map<string, Contributor>,
  githubId: string,
  login: string,
  avatarUrl: string,
  stats: ContributorSyncStats,
): Promise<Contributor> {
  const run = async (): Promise<Contributor> => {
    const cached = cache.get(githubId)
    if (cached) {
      if (cached.login !== login || cached.avatarUrl !== avatarUrl) {
        const updated = (await payload.update({
          collection: 'contributors',
          context: SYNC_CONTEXT,
          data: { avatarUrl, login },
          depth: 0,
          id: cached.id,
          overrideAccess: true,
        })) as Contributor
        cache.set(githubId, updated)
        stats.contributorsUpdated++
        return updated
      }
      return cached
    }
    try {
      const created = (await payload.create({
        collection: 'contributors',
        context: SYNC_CONTEXT,
        data: {
          avatarUrl: avatarUrl || avatarUrlFor(githubId),
          githubId,
          login,
        },
        depth: 0,
        overrideAccess: true,
      })) as Contributor
      cache.set(githubId, created)
      stats.contributorsCreated++
      return created
    } catch (err) {
      // Another parallel fetch may have created it first.
      const { docs } = await payload.find({
        collection: 'contributors',
        depth: 0,
        limit: 1,
        overrideAccess: true,
        where: { githubId: { equals: githubId } },
      })
      if (docs[0]) {
        cache.set(githubId, docs[0] as Contributor)
        return docs[0] as Contributor
      }
      throw err
    }
  }

  const pending = contributorLocks.get(githubId)
  if (pending) return pending
  const promise = run().finally(() => {
    contributorLocks.delete(githubId)
  })
  contributorLocks.set(githubId, promise)
  return promise
}

async function loadExistingWeeks(
  payload: Payload,
  repoId: number | string,
): Promise<PersonBuckets> {
  const { docs } = await payload.find({
    collection: 'contributions',
    depth: 1,
    overrideAccess: true,
    pagination: false,
    where: { repository: { equals: repoId } },
  })
  const buckets: PersonBuckets = new Map()
  for (const doc of docs as Contribution[]) {
    const contributor =
      typeof doc.contributor === 'object' && doc.contributor ? doc.contributor : null
    if (!contributor?.githubId) continue
    buckets.set(contributor.githubId, {
      avatarUrl: contributor.avatarUrl || avatarUrlFor(contributor.githubId),
      login: contributor.login,
      weeks: Array.isArray(doc.weeks) ? (doc.weeks as WeekCounts[]) : [],
    })
  }
  return buckets
}

async function writeBuckets(
  payload: Payload,
  repo: ContributionRepository,
  buckets: PersonBuckets,
  contributorCache: Map<string, Contributor>,
  now: Date,
  stats: ContributorSyncStats,
): Promise<void> {
  const { docs: existing } = await payload.find({
    collection: 'contributions',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    where: { repository: { equals: repo.id } },
  })
  const byContributor = new Map(
    (existing as Contribution[]).map((doc) => [
      String(typeof doc.contributor === 'object' ? doc.contributor?.id : doc.contributor),
      doc,
    ]),
  )
  const seenContributorIds = new Set<string>()

  for (const [githubId, person] of buckets) {
    if (!person.weeks.length) continue
    const contributor = await ensureContributor(
      payload,
      contributorCache,
      githubId,
      person.login,
      person.avatarUrl,
      stats,
    )
    seenContributorIds.add(String(contributor.id))
    const totals = allPeriodTotals(person.weeks, now)
    const lastWeek = person.weeks[person.weeks.length - 1]?.w
    const data = {
      contributor: contributor.id,
      project: repo.project,
      repository: repo.id,
      scope: repo.scope,
      totals,
      weeks: person.weeks,
    }
    const prev = byContributor.get(String(contributor.id))
    if (!prev) {
      await payload.create({
        collection: 'contributions',
        context: SYNC_CONTEXT,
        data,
        depth: 0,
        overrideAccess: true,
      })
      stats.contributionsWritten++
    } else {
      const changes = changedFields(prev, data)
      if (Object.keys(changes).length) {
        await payload.update({
          collection: 'contributions',
          context: SYNC_CONTEXT,
          data: changes,
          depth: 0,
          id: prev.id,
          overrideAccess: true,
        })
        stats.contributionsWritten++
      }
    }
    if (lastWeek) {
      const lastAt = new Date(`${lastWeek}T00:00:00.000Z`).toISOString()
      if (!contributor.lastContributionAt || contributor.lastContributionAt < lastAt) {
        await payload.update({
          collection: 'contributors',
          context: SYNC_CONTEXT,
          data: { lastContributionAt: lastAt },
          depth: 0,
          id: contributor.id,
          overrideAccess: true,
        })
      }
    }
  }

  for (const doc of existing as Contribution[]) {
    const contributorId = String(
      typeof doc.contributor === 'object' ? doc.contributor?.id : doc.contributor,
    )
    if (seenContributorIds.has(contributorId)) continue
    await payload.delete({
      collection: 'contributions',
      context: SYNC_CONTEXT,
      id: doc.id,
      overrideAccess: true,
    })
    stats.contributionsDeleted++
  }
}

function sumScopeTotals(scopeRows: Contribution[], withProjects: boolean, now: Date) {
  const periods = allPeriodTotals([], now)
  return Object.fromEntries(
    Object.keys(periods).map((period) => {
      let commits = 0
      let pullRequests = 0
      let reviews = 0
      let projects = 0
      for (const row of scopeRows) {
        const t = row.totals?.[period as keyof NonNullable<Contribution['totals']>]
        if (!t) continue
        commits += t.commits ?? 0
        pullRequests += t.pullRequests ?? 0
        reviews += t.reviews ?? 0
        if ((t.score ?? 0) > 0) projects++
      }
      const score = commits + pullRequests * 5 + reviews * 2
      return [
        period,
        withProjects
          ? { commits, projects, pullRequests, reviews, score }
          : { commits, pullRequests, reviews, score },
      ]
    }),
  )
}

async function recomputeAllWindows(payload: Payload, now: Date): Promise<void> {
  const { docs: contributions } = await payload.find({
    collection: 'contributions',
    depth: 0,
    overrideAccess: true,
    pagination: false,
  })
  for (const doc of contributions as Contribution[]) {
    const weeks = Array.isArray(doc.weeks) ? (doc.weeks as WeekCounts[]) : []
    const totals = allPeriodTotals(weeks, now)
    const changes = changedFields(doc, { totals })
    if (!Object.keys(changes).length) continue
    await payload.update({
      collection: 'contributions',
      context: SYNC_CONTEXT,
      data: changes,
      depth: 0,
      id: doc.id,
      overrideAccess: true,
    })
  }

  const { docs: contributors } = await payload.find({
    collection: 'contributors',
    depth: 0,
    overrideAccess: true,
    pagination: false,
  })
  const { docs: allContributions } = await payload.find({
    collection: 'contributions',
    depth: 0,
    overrideAccess: true,
    pagination: false,
  })

  const byContributor = new Map<string, Contribution[]>()
  for (const c of allContributions as Contribution[]) {
    const id = String(typeof c.contributor === 'object' ? c.contributor?.id : c.contributor)
    const list = byContributor.get(id) ?? []
    list.push(c)
    byContributor.set(id, list)
  }

  for (const contributor of contributors as Contributor[]) {
    const rows = byContributor.get(String(contributor.id)) ?? []
    const nextStats = {
      core: sumScopeTotals(
        rows.filter((r) => r.scope === 'core'),
        false,
        now,
      ),
      ecosystem: sumScopeTotals(
        rows.filter((r) => r.scope === 'ecosystem'),
        true,
        now,
      ),
    }
    const changes = changedFields(contributor, { stats: nextStats })
    if (!Object.keys(changes).length) continue
    await payload.update({
      collection: 'contributors',
      context: SYNC_CONTEXT,
      data: changes,
      depth: 0,
      id: contributor.id,
      overrideAccess: true,
    })
  }
}

export async function syncContributors(
  payload: Payload,
  options: SyncContributorsOptions = {},
): Promise<ContributorSyncResult> {
  const github = options.github ?? createContributorGitHubClient(process.env.GITHUB_TOKEN, payload.logger)
  const now = options.now ?? new Date()
  const forceFull = Boolean(options.full)
  const pendingWait = options.pendingWaitMs ?? STATS_PENDING_WAIT_MS
  const limit = pLimit(CONCURRENCY)
  const stats: ContributorSyncStats = {
    changed: 0,
    contributionsDeleted: 0,
    contributionsWritten: 0,
    contributorsCreated: 0,
    contributorsUpdated: 0,
    fullFetches: 0,
    githubRequests: 0,
    incrementalFetches: 0,
    repos: 0,
    reposFailed: 0,
    reposMissing: 0,
    statsPending: 0,
    unchanged: 0,
  }

  let error: string | undefined
  const orgIds = await syncGitHubOrganizations(payload, options.projectGithub)
  const targets = await buildRepoSet(payload, orgIds)
  stats.repos = targets.length

  const { docs: existingRepos } = await payload.find({
    collection: 'contribution-repositories',
    depth: 0,
    overrideAccess: true,
    pagination: false,
  })
  const repoByName = new Map(
    (existingRepos as ContributionRepository[]).map((r) => [r.fullName.toLowerCase(), r]),
  )

  const repoDocs: ContributionRepository[] = []
  for (const target of targets) {
    const doc = await upsertRepoDoc(payload, target, repoByName.get(target.fullName))
    repoDocs.push(doc)
    repoByName.set(target.fullName, doc)
  }

  // Mark repositories that left the set as excluded (keep contributions for charts).
  const activeNames = new Set(targets.map((t) => t.fullName))
  for (const repo of existingRepos as ContributionRepository[]) {
    if (activeNames.has(repo.fullName.toLowerCase()) || repo.excluded) continue
    await payload.update({
      collection: 'contribution-repositories',
      context: SYNC_CONTEXT,
      data: { excluded: true },
      depth: 0,
      id: repo.id,
      overrideAccess: true,
    })
  }

  let fingerprints: RepoFingerprint[] = []
  try {
    fingerprints = await github.getFingerprints(targets.map((t) => t.fullName))
  } catch (err) {
    error = errorMessage(err)
    payload.logger.error({ err: error }, 'sync contributors: fingerprint check failed')
    return { ...stats, error, githubRequests: github.requestCount(), status: 'failed' }
  }

  const fingerprintByName = new Map(fingerprints.map((f) => [f.fullName.toLowerCase(), f]))
  const toFetch: { full: boolean; repo: ContributionRepository }[] = []
  for (const repo of repoDocs) {
    const fp = fingerprintByName.get(repo.fullName.toLowerCase())
    if (!fp || fp.missing) {
      stats.reposMissing++
      await payload.update({
        collection: 'contribution-repositories',
        context: SYNC_CONTEXT,
        data: { lastSyncError: 'Repository not found on GitHub', lastSyncStatus: 'missing' },
        depth: 0,
        id: repo.id,
        overrideAccess: true,
      })
      continue
    }
    const changed = forceFull || fingerprintChanged(repo, fp)
    if (!changed && !needsFullFetch(repo, now, false)) {
      stats.unchanged++
      continue
    }
    stats.changed++
    toFetch.push({ full: needsFullFetch(repo, now, forceFull), repo })
  }

  const { docs: allContributors } = await payload.find({
    collection: 'contributors',
    depth: 0,
    overrideAccess: true,
    pagination: false,
  })
  const contributorCache = new Map(
    (allContributors as Contributor[]).map((c) => [c.githubId, c]),
  )

  type FetchOutcome = 'failed' | 'missing' | 'ok' | 'pending'

  const fetchOne = async (item: {
    full: boolean
    repo: ContributionRepository
  }): Promise<FetchOutcome> => {
    const { repo } = item
    const fp = fingerprintByName.get(repo.fullName.toLowerCase())!
    try {
      const statsResult = await github.getContributorStats(repo.fullName)
      if (statsResult.kind === 'pending') return 'pending'
      if (statsResult.kind === 'missing') {
        stats.reposMissing++
        await payload.update({
          collection: 'contribution-repositories',
          context: SYNC_CONTEXT,
          data: { lastSyncError: 'Repository not found', lastSyncStatus: 'missing' },
          depth: 0,
          id: repo.id,
          overrideAccess: true,
        })
        return 'missing'
      }

      const full = item.full
      let since: string | undefined
      if (!full && repo.lastSyncedAt) {
        const cutoff = weekStart(
          new Date(new Date(repo.lastSyncedAt).getTime() - 7 * 24 * 60 * 60 * 1000),
        )
        since = weekStartIso(cutoff)
      }
      let prResult = await github.getMergedPullRequests(repo.fullName, since)
      if (prResult.incomplete) {
        prResult = await github.getMergedPullRequests(repo.fullName)
        stats.fullFetches++
      } else if (full || !since) {
        stats.fullFetches++
      } else {
        stats.incrementalFetches++
      }

      const buckets = await loadExistingWeeks(payload, repo.id)
      applyCommitStats(buckets, statsResult.contributors)
      applyPullRequestWeeks(buckets, weeksFromPullRequests(prResult.pullRequests), since ?? null)
      await writeBuckets(payload, repo, buckets, contributorCache, now, stats)

      await payload.update({
        collection: 'contribution-repositories',
        context: SYNC_CONTEXT,
        data: {
          headOid: fp.headOid,
          lastFullSyncAt: full || !since ? now.toISOString() : repo.lastFullSyncAt,
          lastSyncError: null,
          lastSyncStatus: 'success',
          lastSyncedAt: now.toISOString(),
          mergedPrCount: fp.mergedPrCount,
        },
        depth: 0,
        id: repo.id,
        overrideAccess: true,
      })
      return 'ok'
    } catch (err) {
      stats.reposFailed++
      payload.logger.error(
        { err: errorMessage(err), fullName: repo.fullName },
        'sync contributors: repository failed',
      )
      await payload.update({
        collection: 'contribution-repositories',
        context: SYNC_CONTEXT,
        data: { lastSyncError: errorMessage(err), lastSyncStatus: 'failed' },
        depth: 0,
        id: repo.id,
        overrideAccess: true,
      })
      return 'failed'
    }
  }

  let queue = [...toFetch]
  for (let pass = 0; pass <= STATS_PENDING_PASSES; pass++) {
    if (pass > 0 && pendingWait > 0) await sleep(pendingWait)
    const stillPending: typeof queue = []
    await Promise.all(
      queue.map((item) =>
        limit(async () => {
          const outcome = await fetchOne(item)
          if (outcome === 'pending') stillPending.push(item)
        }),
      ),
    )
    queue = stillPending
    if (!queue.length) break
  }

  // Anything still pending keeps the old fingerprint.
  for (const { repo } of queue) {
    stats.statsPending++
    await payload.update({
      collection: 'contribution-repositories',
      context: SYNC_CONTEXT,
      data: {
        lastSyncError: 'Contributor stats still computing (HTTP 202)',
        lastSyncStatus: 'pending',
      },
      depth: 0,
      id: repo.id,
      overrideAccess: true,
    })
  }

  await recomputeAllWindows(payload, now)

  // Refresh member badges, contribution-based organization links, and ratings.
  const { docs: linkedUsers } = await payload.find({
    collection: 'users',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    where: { githubId: { exists: true } },
  })
  for (const user of linkedUsers) await relinkUser(payload, user.id)
  await refreshAllContributorOrganizations(payload)
  await recomputeOrganizationRatings(payload)

  stats.githubRequests = github.requestCount()
  const status: ContributorSyncResult['status'] =
    stats.reposFailed > 0 && stats.changed > 0 && stats.reposFailed >= stats.changed
      ? 'failed'
      : stats.reposFailed > 0 || stats.statsPending > 0 || stats.reposMissing > 0
        ? 'partial'
        : 'success'

  if (status === 'failed' && !error) error = 'Every changed repository failed'

  return { ...stats, error, status }
}
