import type { TaskConfig } from 'payload'

import { syncContributors } from '@/sync/contributors'

export const syncContributorsTask: TaskConfig<'syncContributors'> = {
  slug: 'syncContributors',
  inputSchema: [{ name: 'full', type: 'checkbox' }],
  outputSchema: [{ name: 'result', type: 'json' }],
  retries: 2,
  schedule: [{ cron: '0 4 * * *', queue: 'sync' }],
  handler: async ({ input, req }) => {
    const result = await syncContributors(req.payload, { full: Boolean(input?.full) })
    req.payload.logger.info({ job: 'syncContributors', result }, 'job syncContributors: finished')

    if (result.status === 'failed')
      throw new Error(`syncContributors: ${result.error ?? 'contributor sync failed'}`)
    return { output: { result } }
  },
}
