import type { TaskConfig } from 'payload'

import { syncPosts } from '@/sync/posts'
import { finishSyncRun, postsRunStatus, startSyncRun } from '@/sync/runs'

export const syncPostsTask: TaskConfig<'syncPosts'> = {
  slug: 'syncPosts',
  inputSchema: [{ name: 'sourceId', type: 'text' }],
  outputSchema: [{ name: 'results', type: 'json' }],
  retries: 2,
  schedule: [{ cron: '0 */6 * * *', queue: 'sync' }],
  handler: async ({ input, job, req }) => {
    const run = await startSyncRun({
      input,
      jobId: job.id,
      meta: job.meta,
      payload: req.payload,
      req,
      task: 'syncPosts',
    })
    let finished = false
    try {
      const results = await syncPosts(req.payload, { sourceId: input?.sourceId || undefined })
      req.payload.logger.info({ job: 'syncPosts', results }, 'job syncPosts: finished')
      const status = postsRunStatus(results)
      const error =
        status === 'failed'
          ? `every source failed (${results.map((r) => `${r.source}: ${r.error}`).join('; ')})`
          : undefined
      await finishSyncRun({ error, payload: req.payload, req, run, stats: results, status })
      finished = true
      if (status === 'failed') throw new Error(`syncPosts: ${error}`)
      return { output: { results } }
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
