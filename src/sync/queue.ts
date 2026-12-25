import type { Payload, PayloadRequest } from 'payload'

import type { PayloadJob } from '@/payload-types'

export const SYNC_TASKS = {
  contributors: 'syncContributors',
  projects: 'syncProjects',
  posts: 'syncPosts',
} as const

export type SyncTaskKey = keyof typeof SYNC_TASKS
export type SyncTaskSlug = (typeof SYNC_TASKS)[SyncTaskKey]

export type SyncQueueInput = {
  full?: boolean
  sourceId?: string
}

const jobMeta = (job: PayloadJob): Record<string, unknown> =>
  job.meta && typeof job.meta === 'object' && !Array.isArray(job.meta)
    ? { ...(job.meta as Record<string, unknown>) }
    : {}

const waitUntilMs = (job: PayloadJob): number | null => {
  if (!job.waitUntil) return null
  const ms = new Date(job.waitUntil).getTime()
  return Number.isNaN(ms) ? null : ms
}

/** Processing, or runnable now (no future waitUntil). Failed jobs with hasError are ignored by the query. */
export const isRunnableOrActive = (job: PayloadJob, now = Date.now()): boolean => {
  if (job.processing) return true
  const until = waitUntilMs(job)
  return until === null || until <= now
}

export const findOpenJobs = async (
  payload: Payload,
  taskSlug: string,
  req?: PayloadRequest,
): Promise<PayloadJob[]> => {
  const { docs } = await payload.find({
    collection: 'payload-jobs',
    depth: 0,
    limit: 20,
    pagination: false,
    req,
    sort: 'createdAt',
    where: {
      and: [
        { taskSlug: { equals: taskSlug } },
        { completedAt: { exists: false } },
        { hasError: { not_equals: true } },
      ],
    },
  })
  return docs
}

export type QueueSyncResult = {
  alreadyQueued: boolean
  jobId: number | string
}

/**
 * Make a sync task runnable now. A future scheduled job is pulled forward instead of
 * waiting for its cron `waitUntil` ([ADR-040](../../spec/decisions/0040-immediate-sync-and-status.md)).
 */
export const queueOrAdvanceSync = async ({
  input = {},
  payload,
  req,
  task,
}: {
  input?: SyncQueueInput
  payload: Payload
  req?: PayloadRequest
  task: SyncTaskSlug
}): Promise<QueueSyncResult> => {
  const open = await findOpenJobs(payload, task, req)
  const processing = open.find((job) => job.processing)
  if (processing) return { alreadyQueued: true, jobId: processing.id }

  const existing = open[0]
  const jobInput =
    task === 'syncPosts'
      ? { sourceId: input.sourceId }
      : task === 'syncContributors'
        ? { full: input.full }
        : {}

  if (existing) {
    await payload.update({
      collection: 'payload-jobs',
      data: {
        input: jobInput,
        meta: { ...jobMeta(existing), trigger: 'manual' },
        waitUntil: null,
      },
      id: existing.id,
      req,
    })
    payload.logger.info({ jobId: existing.id, task }, 'sync: open job made runnable now')
    return { alreadyQueued: false, jobId: existing.id }
  }

  const queued =
    task === 'syncPosts'
      ? await payload.jobs.queue({
          input: { sourceId: input.sourceId },
          meta: { trigger: 'manual' },
          queue: 'sync',
          req,
          task,
        })
      : task === 'syncContributors'
        ? await payload.jobs.queue({
            input: { full: input.full },
            meta: { trigger: 'manual' },
            queue: 'sync',
            req,
            task,
          })
        : await payload.jobs.queue({
            input: {},
            meta: { trigger: 'manual' },
            queue: 'sync',
            req,
            task,
          })
  payload.logger.info({ jobId: queued.id, task }, 'sync: job queued manually')
  return { alreadyQueued: false, jobId: queued.id }
}
