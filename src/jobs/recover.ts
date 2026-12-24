import type { Payload } from 'payload'

import { isJobHeartbeating } from '@/sync/runs'

const jobsAutorunEnabled = () => process.env.JOBS_AUTORUN !== 'false'

/** A live sync heartbeats the job every 15s. Five minutes without a write means the runner is gone. */
export const ORPHANED_JOB_STALE_MS = 5 * 60 * 1000
const RECOVERY_INTERVAL_MS = 30_000
const RECOVERY_TIMER_KEY = '__plcOrphanRecoveryTimer'
const RECOVERY_PAYLOAD_KEY = '__plcOrphanRecoveryPayload'
const BOOTSTRAP_KEY = '__plcJobsRunnerBootstrapped'

type ReleaseOptions = {
  /** Startup of the only jobs runner: any processing job this process is not heartbeating is orphaned. */
  immediate?: boolean
}

const recoveryTimer = (): ReturnType<typeof setInterval> | undefined =>
  (globalThis as Record<string, unknown>)[RECOVERY_TIMER_KEY] as ReturnType<typeof setInterval> | undefined

const setRecoveryTimer = (timer: ReturnType<typeof setInterval> | undefined) => {
  ;(globalThis as Record<string, unknown>)[RECOVERY_TIMER_KEY] = timer
}

/** Jobs left `processing` after the runner stopped cannot be picked up again until the flag is cleared. */
export const releaseOrphanedJobs = async (
  payload: Payload,
  { immediate = false }: ReleaseOptions = {},
): Promise<void> => {
  if (!jobsAutorunEnabled()) return

  const staleAt = new Date(Date.now() - ORPHANED_JOB_STALE_MS).toISOString()
  const { docs } = await payload.find({
    collection: 'payload-jobs',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    where: immediate
      ? { processing: { equals: true } }
      : {
          and: [{ processing: { equals: true } }, { updatedAt: { less_than: staleAt } }],
        },
  })
  const orphans = immediate ? docs.filter((job) => !isJobHeartbeating(job.id)) : docs
  if (orphans.length === 0) return

  const jobIds = orphans.map((job) => String(job.id))
  await payload.update({
    collection: 'payload-jobs',
    data: { processing: false },
    overrideAccess: true,
    where: { id: { in: jobIds } },
  })

  await payload.update({
    collection: 'sync-runs',
    data: {
      error: 'Interrupted because the job runner stopped.',
      finishedAt: new Date().toISOString(),
      status: 'failed',
    },
    overrideAccess: true,
    where: {
      and: [{ status: { equals: 'running' } }, { jobId: { in: jobIds } }],
    },
  })
  payload.logger.info({ immediate, jobIds }, 'jobs: released orphaned processing jobs')
}

/** Recheck stale processing jobs while this process is the jobs runner. */
export const startOrphanRecovery = (payload: Payload): void => {
  if (!jobsAutorunEnabled()) return
  const globals = globalThis as Record<string, unknown>
  if (recoveryTimer() && globals[RECOVERY_PAYLOAD_KEY] === payload) return
  const previous = recoveryTimer()
  if (previous) clearInterval(previous)
  globals[RECOVERY_PAYLOAD_KEY] = payload
  setRecoveryTimer(
    setInterval(() => {
      void releaseOrphanedJobs(payload).catch((err: unknown) => {
        payload.logger.error({ err }, 'jobs: orphan recovery failed')
      })
    }, RECOVERY_INTERVAL_MS),
  )
}

/** Called from Payload `onInit` on web (when autorun is on) and on the worker. */
export const recoverJobsOnInit = async (payload: Payload): Promise<void> => {
  const globals = globalThis as Record<string, unknown>
  // Immediate release is for a real process start. Payload `onInit` can run again on HMR.
  if (!globals[BOOTSTRAP_KEY]) {
    globals[BOOTSTRAP_KEY] = true
    await releaseOrphanedJobs(payload, { immediate: true })
  }
  startOrphanRecovery(payload)
}
