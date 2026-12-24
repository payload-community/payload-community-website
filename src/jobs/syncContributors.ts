import type { TaskConfig } from 'payload'

import { syncContributors } from '@/sync/contributors'
import { finishSyncRun, startSyncRun } from '@/sync/runs'

export const syncContributorsTask: TaskConfig<'syncContributors'> = {
  slug: 'syncContributors',
  inputSchema: [{ name: 'full', type: 'checkbox' }],
  outputSchema: [{ name: 'result', type: 'json' }],
  retries: 2,
  schedule: [{ cron: '0 4 * * *', queue: 'sync' }],
  handler: async ({ input, job, req }) => {
    const run = await startSyncRun({
      input,
      jobId: job.id,
      meta: job.meta,
      payload: req.payload,
      req,
      task: 'syncContributors',
    })
    let finished = false
    try {
      const result = await syncContributors(req.payload, { full: Boolean(input?.full) })
      req.payload.logger.info({ job: 'syncContributors', result }, 'job syncContributors: finished')
      await finishSyncRun({
        error: result.error,
        payload: req.payload,
        req,
        run,
        stats: result,
        status: result.status,
      })
      finished = true
      if (result.status === 'failed')
        throw new Error(`syncContributors: ${result.error ?? 'contributor sync failed'}`)
      return { output: { result } }
    } catch (err) {
      if (!finished) {
        await finishSyncRun({
          error: err instanceof Error ? err.message : String(err),
          payload: req.payload,
          req,
          run,
          status: 'failed',
        })
      }
      throw err
    }
  },
}
