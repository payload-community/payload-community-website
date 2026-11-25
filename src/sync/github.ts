import { retry } from '@octokit/plugin-retry'
import { throttling } from '@octokit/plugin-throttling'
import { Octokit } from '@octokit/rest'
import type { Payload } from 'payload'

/** Shared throttled Octokit for plugin and contributor syncs. */
export function createOctokit(token: string | undefined, logger: Payload['logger']): Octokit {
  const ThrottledOctokit = Octokit.plugin(throttling, retry)
  return new ThrottledOctokit({
    auth: token || undefined,
    throttle: {
      onRateLimit: (retryAfter, options, _octokit, retryCount) => {
        logger.warn({ retryAfter, url: options.url }, 'sync: GitHub rate limit hit')
        return retryCount < 2
      },
      onSecondaryRateLimit: (retryAfter, options) => {
        logger.warn({ retryAfter, url: options.url }, 'sync: GitHub secondary rate limit hit')
        return true
      },
    },
    userAgent: 'payload-cms-community-portal',
  })
}

export const isNotFound = (err: unknown): boolean => (err as { status?: number })?.status === 404

export const isAccepted = (err: unknown): boolean => (err as { status?: number })?.status === 202

export const splitFullName = (fullName: string) => {
  const [owner, repo] = fullName.split('/')
  return { owner, repo }
}
