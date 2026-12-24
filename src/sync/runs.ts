import type { Payload, PayloadRequest } from 'payload'

import type { SyncRun } from '@/payload-types'

import type { SyncTaskSlug } from './queue'

const SYSTEM = { system: true } as const
const HEARTBEAT_MS = 15_000
const HEARTBEATS_KEY = '__plcSyncRunHeartbeats'

type Heartbeat = { jobId: string; timer: ReturnType<typeof setInterval> }

const heartbeats = (): Map<string, Heartbeat> => {
  const stored = (globalThis as Record<string, unknown>)[HEARTBEATS_KEY]
  if (stored instanceof Map) return stored as Map<string, Heartbeat>
  const created = new Map<string, Heartbeat>()
  ;(globalThis as Record<string, unknown>)[HEARTBEATS_KEY] = created
  return created
}

/** True when this process is still heartbeating the job (used to spare live runs on HMR re-init). */
export const isJobHeartbeating = (jobId: number | string): boolean => {
  const id = String(jobId)
  for (const beat of heartbeats().values()) {
    if (beat.jobId === id) return true
  }
  return false
}

const triggerOf = (meta: unknown): SyncRun['trigger'] =>
  meta && typeof meta === 'object' && !Array.isArray(meta) && (meta as { trigger?: unknown }).trigger === 'manual'
    ? 'manual'
    : 'schedule'

export const stopSyncRunHeartbeat = (runId: string) => {
  const beat = heartbeats().get(runId)
  if (!beat) return
  clearInterval(beat.timer)
  heartbeats().delete(runId)
}

/** Keep the job `updatedAt` fresh so a crashed runner can be distinguished from a live sync. */
const startHeartbeat = async (payload: Payload, jobId: number | string, runId: string) => {
  stopSyncRunHeartbeat(runId)
  const beat = async () => {
    try {
      await payload.update({
        collection: 'payload-jobs',
        data: { processing: true },
        id: jobId,
        overrideAccess: true,
      })
    } catch (err) {
      payload.logger.error({ err, jobId }, 'sync: job heartbeat failed')
    }
  }
  await beat()
  heartbeats().set(runId, {
    jobId: String(jobId),
    timer: setInterval(() => {
      void beat()
    }, HEARTBEAT_MS),
  })
}

export const startSyncRun = async ({
  input,
  jobId,
  meta,
  payload,
  req,
  task,
}: {
  input?: unknown
  jobId: number | string
  meta?: unknown
  payload: Payload
  req?: PayloadRequest
  task: SyncTaskSlug
}): Promise<SyncRun> => {
  const run = await payload.create({
    collection: 'sync-runs',
    context: SYSTEM,
    data: {
      input: (input ?? {}) as SyncRun['input'],
      jobId: String(jobId),
      startedAt: new Date().toISOString(),
      status: 'running',
      task,
      trigger: triggerOf(meta),
    },
    overrideAccess: true,
    req,
  })
  await startHeartbeat(payload, jobId, run.id)
  return run
}

export const finishSyncRun = async ({
  error,
  payload,
  req,
  run,
  stats,
  status,
}: {
  error?: string
  payload: Payload
  req?: PayloadRequest
  run: SyncRun
  stats?: unknown
  status: Exclude<SyncRun['status'], 'running'>
}): Promise<void> => {
  stopSyncRunHeartbeat(run.id)
  const finishedAt = new Date()
  const startedAt = new Date(run.startedAt).getTime()
  await payload.update({
    collection: 'sync-runs',
    context: SYSTEM,
    data: {
      durationMs: Number.isNaN(startedAt) ? undefined : Math.max(0, finishedAt.getTime() - startedAt),
      error: error ?? null,
      finishedAt: finishedAt.toISOString(),
      stats: (stats ?? null) as SyncRun['stats'],
      status,
    },
    id: run.id,
    overrideAccess: true,
    req,
  })
}

export const postsRunStatus = (
  results: { status: string }[],
): Exclude<SyncRun['status'], 'running'> => {
  if (results.length > 0 && results.every((result) => result.status === 'failed')) return 'failed'
  if (results.some((result) => result.status === 'failed' || result.status === 'partial')) return 'partial'
  return 'success'
}
