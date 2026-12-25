import { after } from 'next/server'
import type { Endpoint } from 'payload'
import { z } from 'zod'

import { isAdmin } from '@/access'
import { jobsAutorunEnabled } from '@/jobs'
import { isCronRequest } from '@/jobs/access'
import { recoverJobsOnInit, releaseOrphanedJobs } from '@/jobs/recover'

import { queueOrAdvanceSync, SYNC_TASKS } from './queue'

const paramsSchema = z.object({ task: z.enum(['contributors', 'posts', 'projects']) })
const bodySchema = z
  .object({
    full: z.boolean().optional(),
    sourceId: z.string().min(1).optional(),
  })
  .default({})

const error = (message: string, status: number) =>
  Response.json({ errors: [{ message }] }, { status })

/**
 * Payload starts its job cron only when the first `getPayload` call passes `cron: true`.
 * A website request can win that race, so Sync now starts the runner if it is still missing.
 */
const ensureJobRunner = async (payload: Parameters<Endpoint['handler']>[0]['payload']) => {
  if (!jobsAutorunEnabled() || payload.crons.length > 0) return
  await payload._initializeCrons()
}

/** Start a runnable job on this process after the response, when this process runs jobs. */
const kickJob = (req: Parameters<Endpoint['handler']>[0], jobId: number | string) => {
  if (!jobsAutorunEnabled()) return
  const run = () => {
    void ensureJobRunner(req.payload)
      .then(() => req.payload.jobs.runByID({ id: jobId, overrideAccess: true }))
      .catch((err: unknown) => {
        req.payload.logger.error({ err, jobId }, 'sync: immediate job start failed')
      })
  }
  try {
    after(run)
  } catch (err) {
    req.payload.logger.error({ err, jobId }, 'sync: could not schedule immediate job start')
  }
}

/**
 * `POST /api/sync/:task` (`posts` | `projects` | `contributors`, spec §9): admins or
 * `Authorization: Bearer CRON_SECRET`. Makes the task runnable now; the worker or
 * this process (when `JOBS_AUTORUN` is on) executes it.
 */
export const syncEndpoint: Endpoint = {
  handler: async (req) => {
    if (!isAdmin(req.user) && !isCronRequest(req.headers)) {
      return error(
        req.t(req.user ? 'error:notAllowedToPerformAction' : 'error:unauthorized'),
        req.user ? 403 : 401,
      )
    }

    const params = paramsSchema.safeParse(req.routeParams)
    if (!params.success) return error(req.t('error:notFound'), 404)
    const body = bodySchema.safeParse(await req.json?.().catch(() => ({})))
    if (!body.success) return error(body.error.issues[0]?.message ?? 'Invalid body', 400)

    const task = SYNC_TASKS[params.data.task]
    await recoverJobsOnInit(req.payload)
    await releaseOrphanedJobs(req.payload)
    const result = await queueOrAdvanceSync({
      input: body.data,
      payload: req.payload,
      req,
      task,
    })
    if (!result.alreadyQueued) kickJob(req, result.jobId)
    return Response.json(result, { status: 202 })
  },
  method: 'post',
  path: '/sync/:task',
}
