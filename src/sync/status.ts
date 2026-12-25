import type { Payload } from 'payload'

import type { PayloadJob, PostSource, SyncRun } from '@/payload-types'

import { findOpenJobs, isRunnableOrActive, type SyncTaskSlug } from './queue'

export const SYNC_STATUS_PAGE_SIZE = 20

export type SyncTaskState = 'idle' | 'queued' | 'running' | 'scheduled'

export type SyncTaskSummary = {
  lastRun: SyncRun | null
  nextScheduledAt: string | null
  state: SyncTaskState
  task: SyncTaskSlug
}

const stateOf = (jobs: PayloadJob[], now = Date.now()): Pick<SyncTaskSummary, 'nextScheduledAt' | 'state'> => {
  if (jobs.some((job) => job.processing)) return { nextScheduledAt: null, state: 'running' }
  if (jobs.some((job) => isRunnableOrActive(job, now))) return { nextScheduledAt: null, state: 'queued' }
  const scheduled = jobs.find((job) => job.waitUntil)
  if (scheduled?.waitUntil) return { nextScheduledAt: scheduled.waitUntil, state: 'scheduled' }
  return { nextScheduledAt: null, state: 'idle' }
}

export const loadSyncSummaries = async (payload: Payload): Promise<SyncTaskSummary[]> => {
  const tasks: SyncTaskSlug[] = ['syncPosts', 'syncProjects', 'syncContributors']
  return Promise.all(
    tasks.map(async (task) => {
      const [jobs, last] = await Promise.all([
        findOpenJobs(payload, task),
        payload.find({
          collection: 'sync-runs',
          depth: 0,
          limit: 1,
          overrideAccess: true,
          sort: '-startedAt',
          where: { task: { equals: task } },
        }),
      ])
      return { lastRun: last.docs[0] ?? null, task, ...stateOf(jobs) }
    }),
  )
}

export const loadSyncHistory = async (
  payload: Payload,
  { page, task }: { page: number; task?: SyncTaskSlug },
) => {
  const result = await payload.find({
    collection: 'sync-runs',
    depth: 0,
    limit: SYNC_STATUS_PAGE_SIZE,
    overrideAccess: true,
    page,
    sort: '-startedAt',
    where: task ? { task: { equals: task } } : undefined,
  })
  return { docs: result.docs, total: result.totalDocs }
}

export const loadPostSourcesForSync = async (payload: Payload): Promise<PostSource[]> => {
  const { docs } = await payload.find({
    collection: 'post-sources',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    sort: 'name',
  })
  return docs
}
