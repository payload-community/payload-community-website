import type { TaskConfig } from 'payload'

import { syncPlugins } from '@/sync/plugins'
import { finishSyncRun, startSyncRun } from '@/sync/runs'

export const syncPluginsTask: TaskConfig<'syncPlugins'> = {
  slug: 'syncPlugins',
  outputSchema: [{ name: 'result', type: 'json' }],
  retries: 2,
  schedule: [{ cron: '0 3 * * *', queue: 'sync' }],
  handler: async ({ job, req }) => {
    const run = await startSyncRun({
      input: job.input,
      jobId: job.id,
      meta: job.meta,
      payload: req.payload,
      req,
      task: 'syncPlugins',
    })
    let finished = false
    try {
      const result = await syncPlugins(req.payload)
      req.payload.logger.info({ job: 'syncPlugins', result }, 'job syncPlugins: finished')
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
        throw new Error(`syncPlugins: ${result.error ?? 'GitHub search failed'}`)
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
