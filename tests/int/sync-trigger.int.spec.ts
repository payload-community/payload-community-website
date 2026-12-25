// @vitest-environment node
import type { MongooseAdapter } from '@payloadcms/db-mongodb'
import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { ORPHANED_JOB_STALE_MS, releaseOrphanedJobs } from '@/jobs/recover'
import { queueOrAdvanceSync } from '@/sync/queue'
import { finishSyncRun, startSyncRun, stopSyncRunHeartbeat } from '@/sync/runs'

import { resetTestDatabase } from '../helpers/testDatabase'

let payload: Payload

beforeAll(async () => {
  process.env.JOBS_AUTORUN = 'false'
  const [{ getPayload }, { default: config }] = await Promise.all([
    import('payload'),
    import('@/payload.config'),
  ])
  payload = await getPayload({ config })
  await resetTestDatabase(payload)
}, 60_000)

beforeEach(async () => {
  await payload.delete({ collection: 'payload-jobs', where: { id: { exists: true } } })
  await payload.delete({ collection: 'sync-runs', where: { id: { exists: true } } })
})

afterAll(async () => {
  await payload?.destroy()
})

describe('sync trigger', () => {
  it('pulls a future scheduled job forward instead of treating it as already queued', async () => {
    const scheduled = await payload.jobs.queue({
      input: {},
      meta: { scheduled: true },
      queue: 'sync',
      task: 'syncProjects',
      waitUntil: new Date(Date.now() + 60 * 60 * 1000),
    })

    const first = await queueOrAdvanceSync({ payload, task: 'syncProjects' })
    expect(first).toEqual({ alreadyQueued: false, jobId: scheduled.id })

    const updated = await payload.findByID({ collection: 'payload-jobs', id: scheduled.id })
    expect(updated.waitUntil).toBeFalsy()
    expect(updated.meta).toMatchObject({ scheduled: true, trigger: 'manual' })

    const second = await queueOrAdvanceSync({ payload, task: 'syncProjects' })
    expect(second).toEqual({ alreadyQueued: false, jobId: scheduled.id })
  })

  it('leaves a job that is already processing alone', async () => {
    const running = await payload.jobs.queue({
      input: {},
      meta: { trigger: 'manual' },
      queue: 'sync',
      task: 'syncContributors',
    })
    await payload.update({
      collection: 'payload-jobs',
      data: { processing: true },
      id: running.id,
    })

    const result = await queueOrAdvanceSync({ payload, task: 'syncContributors' })
    expect(result).toEqual({ alreadyQueued: true, jobId: running.id })
  })

  it('queues a new job when none is open', async () => {
    const result = await queueOrAdvanceSync({ payload, task: 'syncPosts' })
    expect(result.alreadyQueued).toBe(false)
    const job = await payload.findByID({ collection: 'payload-jobs', id: result.jobId })
    expect(job.taskSlug).toBe('syncPosts')
    expect(job.meta).toMatchObject({ trigger: 'manual' })
  })

  const backdateJob = async (jobId: number | string, ageMs: number) => {
    const jobs = (payload.db as unknown as MongooseAdapter).collections['payload-jobs']
    await jobs.findByIdAndUpdate(
      jobId,
      { $set: { updatedAt: new Date(Date.now() - ageMs) } },
      { timestamps: false },
    )
  }

  it('releases a job left processing by a previous process', async () => {
    const previous = process.env.JOBS_AUTORUN
    process.env.JOBS_AUTORUN = 'true'
    try {
      const orphan = await payload.jobs.queue({
        input: {},
        meta: { scheduled: true },
        queue: 'sync',
        task: 'syncProjects',
      })
      await payload.update({
        collection: 'payload-jobs',
        data: { processing: true },
        id: orphan.id,
      })
      const run = await startSyncRun({
        input: {},
        jobId: orphan.id,
        meta: { scheduled: true },
        payload,
        task: 'syncProjects',
      })
      stopSyncRunHeartbeat(run.id)
      await backdateJob(orphan.id, 60 * 60 * 1000)
      const backdated = await payload.findByID({ collection: 'payload-jobs', id: orphan.id })
      expect(new Date(backdated.updatedAt).getTime()).toBeLessThan(Date.now() - 30 * 60 * 1000)

      await releaseOrphanedJobs(payload)

      const released = await payload.findByID({ collection: 'payload-jobs', id: orphan.id })
      expect(released.processing).toBe(false)
      const stored = await payload.findByID({ collection: 'sync-runs', id: run.id })
      expect(stored.status).toBe('failed')
      expect(stored.error).toMatch(/Interrupted/)
    } finally {
      process.env.JOBS_AUTORUN = previous
    }
  })

  it('keeps a processing job whose heartbeat is newer than five minutes', async () => {
    const previous = process.env.JOBS_AUTORUN
    process.env.JOBS_AUTORUN = 'true'
    try {
      const live = await payload.jobs.queue({
        input: {},
        queue: 'sync',
        task: 'syncProjects',
      })
      await payload.update({
        collection: 'payload-jobs',
        data: { processing: true },
        id: live.id,
      })
      await backdateJob(live.id, ORPHANED_JOB_STALE_MS - 60_000)

      await releaseOrphanedJobs(payload)

      const kept = await payload.findByID({ collection: 'payload-jobs', id: live.id })
      expect(kept.processing).toBe(true)
    } finally {
      process.env.JOBS_AUTORUN = previous
    }
  })

  it('keeps a processing job this process is still heartbeating on runner startup', async () => {
    const previous = process.env.JOBS_AUTORUN
    process.env.JOBS_AUTORUN = 'true'
    let runId: string | undefined
    try {
      const live = await payload.jobs.queue({
        input: {},
        queue: 'sync',
        task: 'syncProjects',
      })
      await payload.update({
        collection: 'payload-jobs',
        data: { processing: true },
        id: live.id,
      })
      const run = await startSyncRun({
        input: {},
        jobId: live.id,
        meta: { scheduled: true },
        payload,
        task: 'syncProjects',
      })
      runId = run.id

      await releaseOrphanedJobs(payload, { immediate: true })

      const kept = await payload.findByID({ collection: 'payload-jobs', id: live.id })
      expect(kept.processing).toBe(true)
      const stored = await payload.findByID({ collection: 'sync-runs', id: run.id })
      expect(stored.status).toBe('running')
    } finally {
      if (runId) stopSyncRunHeartbeat(runId)
      process.env.JOBS_AUTORUN = previous
    }
  })

  it('releases a processing job on runner startup even when the heartbeat is fresh', async () => {
    const previous = process.env.JOBS_AUTORUN
    process.env.JOBS_AUTORUN = 'true'
    try {
      const orphan = await payload.jobs.queue({
        input: {},
        queue: 'sync',
        task: 'syncContributors',
      })
      await payload.update({
        collection: 'payload-jobs',
        data: { processing: true },
        id: orphan.id,
      })
      const run = await payload.create({
        collection: 'sync-runs',
        data: {
          jobId: String(orphan.id),
          startedAt: new Date().toISOString(),
          status: 'running',
          task: 'syncContributors',
          trigger: 'manual',
        },
        overrideAccess: true,
      })

      await releaseOrphanedJobs(payload, { immediate: true })

      const released = await payload.findByID({ collection: 'payload-jobs', id: orphan.id })
      expect(released.processing).toBe(false)
      const stored = await payload.findByID({ collection: 'sync-runs', id: run.id })
      expect(stored.status).toBe('failed')
      expect(stored.error).toMatch(/Interrupted/)
    } finally {
      process.env.JOBS_AUTORUN = previous
    }
  })

  it('records a finished sync run', async () => {
    const job = await payload.jobs.queue({
      input: {},
      queue: 'sync',
      task: 'syncProjects',
    })
    const run = await startSyncRun({
      input: {},
      jobId: job.id,
      meta: { trigger: 'manual' },
      payload,
      task: 'syncProjects',
    })
    expect(run.status).toBe('running')
    await finishSyncRun({
      payload,
      run,
      stats: { created: 1 },
      status: 'success',
    })
    const stored = await payload.findByID({ collection: 'sync-runs', id: run.id })
    expect(stored).toMatchObject({
      jobId: String(job.id),
      stats: { created: 1 },
      status: 'success',
      task: 'syncProjects',
      trigger: 'manual',
    })
    expect(stored.durationMs).toBeGreaterThanOrEqual(0)
  })
})
