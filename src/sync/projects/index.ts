import pLimit from 'p-limit'
import type { Payload } from 'payload'

import type { Project } from '@/payload-types'

import { changedFields, SYNC_CONTEXT, updateSyncedEntry } from '../write'
import {
  createGitHubClient,
  type GitHubClient,
  type SearchResult,
  type TypedGitHubRepo,
} from './github'
import { githubFields, importedFields, keepRepo } from './mapper'
import {
  EMPTY_NPM_INFO,
  fetchNpmInfo,
  packageNameFrom,
  type NpmFetchOptions,
  type NpmInfo,
} from './npm'

const CONCURRENCY = 4
/** npm's downloads API rate-limits bursts (HTTP 429). */
const NPM_CONCURRENCY = 2
/** Projects refreshed more recently than this and not pushed since keep their npm data (manual reruns). */
export const REFRESH_INTERVAL_MS = 12 * 60 * 60 * 1000

export type ProjectSyncStats = {
  created: number
  failed: number
  hidden: number
  manualMissing: number
  manualRefreshed: number
  /** Download counts that could not be refreshed (kept from the previous run). */
  npmFailures: number
  skipped: number
  unchanged: number
  unhidden: number
  updated: number
}

export type ProjectSyncResult = ProjectSyncStats & {
  error?: string
  incomplete: boolean
  searchTotal: number
  status: 'failed' | 'partial' | 'success'
}

export type SyncProjectsOptions = {
  fetch?: typeof fetch
  github?: GitHubClient
  now?: Date
  npm?: NpmFetchOptions
}

const errorMessage = (err: unknown): string => (err instanceof Error ? err.message : String(err))

const npmFieldsOf = (project: Project): NpmInfo => ({
  npmLastPublishedAt: project.npmLastPublishedAt ?? null,
  npmLatestVersion: project.npmLatestVersion ?? null,
  npmWeeklyDownloads: project.npmWeeklyDownloads ?? null,
})

export async function syncProjects(
  payload: Payload,
  options: SyncProjectsOptions = {},
): Promise<ProjectSyncResult> {
  const github = options.github ?? createGitHubClient(process.env.GITHUB_TOKEN, payload.logger)
  const fetchImpl = options.fetch ?? fetch
  const now = options.now ?? new Date()
  const limit = pLimit(CONCURRENCY)
  const npmLimit = pLimit(NPM_CONCURRENCY)
  const stats: ProjectSyncStats = {
    created: 0,
    failed: 0,
    hidden: 0,
    manualMissing: 0,
    manualRefreshed: 0,
    npmFailures: 0,
    skipped: 0,
    unchanged: 0,
    unhidden: 0,
    updated: 0,
  }

  const { docs: projects } = await payload.find({
    collection: 'projects',
    depth: 0,
    draft: true,
    pagination: false,
  })
  const byFullName = new Map(
    projects.filter((p) => p.fullName).map((p) => [p.fullName!.toLowerCase(), p]),
  )

  const isFresh = (project: Project | undefined, pushedAt: string | null): boolean =>
    Boolean(
      project?.lastSyncedAt &&
      (project.lastPushedAt ?? null) === pushedAt &&
      now.getTime() - new Date(project.lastSyncedAt).getTime() < REFRESH_INTERVAL_MS,
    )

  const npmInfo = async (
    name: string | null | undefined,
    current: Project | undefined,
  ): Promise<NpmInfo> => {
    if (!name) return EMPTY_NPM_INFO
    const info = await npmLimit(() => fetchNpmInfo(name, fetchImpl, options.npm))
    if (!info) return EMPTY_NPM_INFO
    const { downloadsUnavailable, ...fields } = info
    if (!downloadsUnavailable) return fields
    stats.npmFailures++
    payload.logger.warn({ npmPackage: name }, 'sync projects: npm downloads unavailable')
    return { ...fields, npmWeeklyDownloads: current?.npmWeeklyDownloads ?? null }
  }

  /** Creates or updates; `fresh` projects only get their GitHub counters, without a new `lastSyncedAt`. */
  const write = async (
    existing: Project | undefined,
    fields: Record<string, unknown>,
    fresh: boolean,
  ) => {
    const data = fresh ? fields : { ...fields, lastSyncedAt: now.toISOString() }
    if (!existing) {
      await payload.create({
        collection: 'projects',
        context: SYNC_CONTEXT,
        data: { ...data, _status: 'published', origin: 'imported' } as never,
        draft: false,
      })
      stats.created++
      return
    }
    const { lastSyncedAt, ...changes } = changedFields(existing, data)
    if (Object.keys(changes).length > 0) {
      await updateSyncedEntry(payload, 'projects', existing.id, {
        ...changes,
        ...(lastSyncedAt ? { lastSyncedAt } : {}),
      })
      stats.updated++
    } else {
      if (lastSyncedAt)
        await payload.db.updateOne({
          collection: 'projects',
          data: { lastSyncedAt },
          id: existing.id,
        })
      stats.unchanged++
    }
  }

  const upsertRepo = async (repo: TypedGitHubRepo) => {
    const existing = byFullName.get(repo.full_name.toLowerCase())
    const gh = githubFields(repo)
    const fresh = isFresh(existing, gh.lastPushedAt)

    if (existing && existing.origin !== 'imported') {
      const npm = fresh ? npmFieldsOf(existing) : await npmInfo(existing.npmPackage, existing)
      await write(existing, { ...gh, ...npm }, fresh)
      return
    }

    let npmPackage = existing?.npmPackage ?? null
    let npm = existing ? npmFieldsOf(existing) : EMPTY_NPM_INFO
    if (!fresh) {
      npmPackage = packageNameFrom(await github.getPackageJson(repo.full_name))
      npm = await npmInfo(npmPackage, existing)
    }
    if (existing?.hidden) stats.unhidden++
    await write(
      existing,
      {
        ...gh,
        ...importedFields(repo),
        ...npm,
        hidden: false,
        npmPackage,
        type: repo.projectType,
      },
      fresh,
    )
  }

  let search: SearchResult | null = null
  let error: string | undefined
  try {
    search = await github.searchProjectRepos()
  } catch (err) {
    error = errorMessage(err)
    payload.logger.error({ err: error }, 'sync projects: GitHub search failed')
  }

  const seen = new Set<string>()
  if (search) {
    const unique = new Map(search.repos.map((repo) => [repo.full_name.toLowerCase(), repo]))
    stats.skipped += search.invalid
    await Promise.all(
      [...unique].map(([fullName, repo]) =>
        limit(async () => {
          if (!keepRepo(repo)) {
            stats.skipped++
            return
          }
          seen.add(fullName)
          try {
            await upsertRepo(repo)
          } catch (err) {
            stats.failed++
            payload.logger.error(
              { err: errorMessage(err), fullName },
              'sync projects: repository failed',
            )
          }
        }),
      ),
    )

    if (search.incomplete) {
      payload.logger.warn(
        { totalCount: search.totalCount },
        'sync projects: incomplete search, hiding skipped',
      )
    } else {
      for (const project of projects) {
        if (
          project.origin !== 'imported' ||
          project.hidden ||
          !project.fullName ||
          seen.has(project.fullName.toLowerCase())
        )
          continue
        try {
          await updateSyncedEntry(payload, 'projects', project.id, { hidden: true })
          stats.hidden++
        } catch (err) {
          stats.failed++
          payload.logger.error(
            { err: errorMessage(err), fullName: project.fullName },
            'sync projects: hiding failed',
          )
        }
      }
    }
  }

  const manual = projects.filter(
    (p) => p.origin !== 'imported' && !(p.fullName && seen.has(p.fullName.toLowerCase())),
  )
  await Promise.all(
    manual.map((project) =>
      limit(async () => {
        try {
          let gh: ReturnType<typeof githubFields> | Record<string, never> = {}
          if (project.fullName) {
            const repo = await github.getRepo(project.fullName)
            if (repo) gh = githubFields(repo)
            else {
              stats.manualMissing++
              payload.logger.warn(
                { fullName: project.fullName, id: project.id },
                'sync projects: manual repository not found',
              )
            }
          }
          const fresh = isFresh(
            project,
            'lastPushedAt' in gh ? gh.lastPushedAt : (project.lastPushedAt ?? null),
          )
          const npm = fresh ? npmFieldsOf(project) : await npmInfo(project.npmPackage, project)
          await write(project, { ...gh, ...npm }, fresh)
          stats.manualRefreshed++
        } catch (err) {
          stats.failed++
          payload.logger.error(
            { err: errorMessage(err), id: project.id },
            'sync projects: manual project failed',
          )
        }
      }),
    ),
  )

  const status: ProjectSyncResult['status'] = !search
    ? 'failed'
    : stats.failed > 0 || stats.npmFailures > 0 || search.incomplete
      ? 'partial'
      : 'success'
  return {
    ...stats,
    error,
    incomplete: search?.incomplete ?? false,
    searchTotal: search?.totalCount ?? 0,
    status,
  }
}
