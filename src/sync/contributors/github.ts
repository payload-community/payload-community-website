import type { Payload } from 'payload'
import { z } from 'zod'

import { FINGERPRINT_BATCH_SIZE, isBotLogin } from '@/contributors/score'

import { createOctokit, isAccepted, isNotFound, splitFullName } from '../github'

export const authorSchema = z
  .object({
    avatar_url: z.string().nullish(),
    id: z.number(),
    login: z.string(),
    type: z.string().nullish(),
  })
  .nullable()

export const statsWeekSchema = z.object({
  a: z.number(),
  c: z.number(),
  d: z.number(),
  w: z.number(), // unix seconds
})

export const statsContributorSchema = z.object({
  author: authorSchema,
  total: z.number(),
  weeks: z.array(statsWeekSchema),
})

export type StatsContributor = z.infer<typeof statsContributorSchema>

export type ContributorStatsResult =
  | { kind: 'ok'; contributors: StatsContributor[] }
  | { kind: 'pending' }
  | { kind: 'missing' }

const gqlAuthorSchema = z
  .object({
    __typename: z.string().optional(),
    avatarUrl: z.string().nullish(),
    databaseId: z.number().nullish(),
    login: z.string().nullish(),
  })
  .nullable()

const gqlReviewSchema = z.object({
  author: gqlAuthorSchema,
  state: z.string().nullish(),
})

const gqlPullRequestSchema = z.object({
  author: gqlAuthorSchema,
  mergedAt: z.string().nullish(),
  number: z.number(),
  reviews: z
    .object({
      nodes: z.array(gqlReviewSchema.nullable()).nullish(),
    })
    .nullish(),
})

export type MergedPullRequest = z.infer<typeof gqlPullRequestSchema>

export type RepoFingerprint = {
  fullName: string
  headOid: string | null
  mergedPrCount: number | null
  missing: boolean
}

export type ContributorGitHubClient = {
  getContributorStats(fullName: string): Promise<ContributorStatsResult>
  getFingerprints(fullNames: string[]): Promise<RepoFingerprint[]>
  getMergedPullRequests(
    fullName: string,
    since?: string,
  ): Promise<{ incomplete: boolean; pullRequests: MergedPullRequest[] }>
  requestCount: () => number
}

/**
 * `PullRequest.author` and `PullRequestReview.author` are `Actor`. That interface
 * has `login` and `avatarUrl`, but `databaseId` exists only on the concrete types.
 */
export const GQL_ACTOR_SELECTION = `__typename login avatarUrl
  ... on User { databaseId }
  ... on Bot { databaseId }
  ... on Organization { databaseId }
  ... on Mannequin { databaseId }`

export const LIST_MERGED_PULL_REQUESTS_QUERY = `query ($owner: String!, $repo: String!, $cursor: String) {
        repository(owner: $owner, name: $repo) {
          pullRequests(states: MERGED, first: 50, after: $cursor, orderBy: { field: UPDATED_AT, direction: DESC }) {
            pageInfo { hasNextPage endCursor }
            nodes {
              number
              mergedAt
              author { ${GQL_ACTOR_SELECTION} }
              reviews(first: 50) { nodes { state author { ${GQL_ACTOR_SELECTION} } } }
            }
          }
        }
      }`

export const SEARCH_MERGED_PULL_REQUESTS_QUERY = `query ($query: String!, $cursor: String) {
        search(type: ISSUE, query: $query, first: 50, after: $cursor) {
          issueCount
          pageInfo { hasNextPage endCursor }
          nodes {
            ... on PullRequest {
              number
              mergedAt
              author { ${GQL_ACTOR_SELECTION} }
              reviews(first: 50) { nodes { state author { ${GQL_ACTOR_SELECTION} } } }
            }
          }
        }
      }`

const oidFromTarget = z
  .object({
    oid: z.string().optional(),
  })
  .nullish()

const fingerprintRepoSchema = z
  .object({
    defaultBranchRef: z
      .object({
        target: oidFromTarget,
      })
      .nullish(),
    nameWithOwner: z.string(),
    pullRequests: z.object({ totalCount: z.number() }).nullish(),
  })
  .nullable()

export const isBotAuthor = (author: {
  __typename?: string | null
  login?: string | null
  type?: string | null
} | null): boolean => {
  if (!author) return true
  if (author.type === 'Bot' || author.__typename === 'Bot') return true
  return isBotLogin(author.login)
}

export function createContributorGitHubClient(
  token: string | undefined,
  logger: Payload['logger'],
): ContributorGitHubClient {
  const octokit = createOctokit(token, logger)
  let requests = 0
  const count = () => {
    requests++
  }

  return {
    requestCount: () => requests,

    async getFingerprints(fullNames) {
      const results: RepoFingerprint[] = []
      for (let i = 0; i < fullNames.length; i += FINGERPRINT_BATCH_SIZE) {
        const batch = fullNames.slice(i, i + FINGERPRINT_BATCH_SIZE)
        const aliases = batch
          .map((fullName, index) => {
            const { owner, repo } = splitFullName(fullName)
            return `r${index}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(repo)}) {
              nameWithOwner
              defaultBranchRef { target { ... on Commit { oid } } }
              pullRequests(states: MERGED) { totalCount }
            }`
          })
          .join('\n')
        count()
        const response = await octokit.graphql<{
          [key: string]: unknown
        }>(`query {\n${aliases}\n}`, {
          request: {
            // Per-alias NOT_FOUND still returns data for the rest.
          },
        }).catch(async (err: unknown) => {
          // GraphQL can return partial data with errors for missing repos.
          const data = (err as { data?: Record<string, unknown> })?.data
          if (data) return data
          throw err
        })

        for (let index = 0; index < batch.length; index++) {
          const fullName = batch[index]!
          const raw = response[`r${index}`]
          const parsed = fingerprintRepoSchema.safeParse(raw)
          if (!parsed.success || parsed.data === null) {
            results.push({ fullName, headOid: null, mergedPrCount: null, missing: true })
            continue
          }
          const target = parsed.data.defaultBranchRef?.target
          results.push({
            fullName: parsed.data.nameWithOwner.toLowerCase(),
            headOid: target && 'oid' in (target ?? {}) ? (target?.oid ?? null) : null,
            mergedPrCount: parsed.data.pullRequests?.totalCount ?? null,
            missing: false,
          })
        }
      }
      return results
    },

    async getContributorStats(fullName) {
      const { owner, repo } = splitFullName(fullName)
      try {
        count()
        const { data, status } = await octokit.rest.repos.getContributorsStats({ owner, repo })
        if (status === 202 || data === undefined) return { kind: 'pending' }
        if (!Array.isArray(data)) return { kind: 'ok', contributors: [] }
        const contributors: StatsContributor[] = []
        for (const item of data) {
          const parsed = statsContributorSchema.safeParse(item)
          if (parsed.success) contributors.push(parsed.data)
        }
        return { kind: 'ok', contributors }
      } catch (err) {
        if (isAccepted(err)) return { kind: 'pending' }
        if (isNotFound(err)) return { kind: 'missing' }
        throw err
      }
    },

    async getMergedPullRequests(fullName, since) {
      if (since) {
        return searchMergedPullRequests(octokit, fullName, since, count, logger)
      }
      return listMergedPullRequests(octokit, fullName, count)
    },
  }
}

async function listMergedPullRequests(
  octokit: ReturnType<typeof createOctokit>,
  fullName: string,
  count: () => void,
): Promise<{ incomplete: boolean; pullRequests: MergedPullRequest[] }> {
  const { owner, repo } = splitFullName(fullName)
  type PrConnection = {
    nodes: unknown[]
    pageInfo: { endCursor: string | null; hasNextPage: boolean }
  }
  const pullRequests: MergedPullRequest[] = []
  let cursor: string | null = null
  let hasNext = true
  while (hasNext) {
    count()
    const data = (await octokit.graphql(LIST_MERGED_PULL_REQUESTS_QUERY, {
      cursor,
      owner,
      repo,
    })) as { repository: { pullRequests: PrConnection } | null }
    const connection = data.repository?.pullRequests
    if (!connection) return { incomplete: false, pullRequests }
    for (const node of connection.nodes) {
      const parsed = gqlPullRequestSchema.safeParse(node)
      if (parsed.success) pullRequests.push(parsed.data)
    }
    hasNext = connection.pageInfo.hasNextPage
    cursor = connection.pageInfo.endCursor
  }
  return { incomplete: false, pullRequests }
}

const SEARCH_RESULT_CAP = 1000

async function searchMergedPullRequests(
  octokit: ReturnType<typeof createOctokit>,
  fullName: string,
  since: string,
  count: () => void,
  logger: Payload['logger'],
): Promise<{ incomplete: boolean; pullRequests: MergedPullRequest[] }> {
  const query = `repo:${fullName} is:pr is:merged merged:>=${since}`
  type SearchResult = {
    search: {
      issueCount: number
      nodes: unknown[]
      pageInfo: { endCursor: string | null; hasNextPage: boolean }
    }
  }
  const pullRequests: MergedPullRequest[] = []
  let cursor: string | null = null
  let hasNext = true
  while (hasNext) {
    count()
    const data = (await octokit.graphql(SEARCH_MERGED_PULL_REQUESTS_QUERY, {
      cursor,
      query,
    })) as SearchResult
    if (data.search.issueCount > SEARCH_RESULT_CAP) {
      logger.warn(
        { fullName, issueCount: data.search.issueCount },
        'sync contributors: search over cap, need full fetch',
      )
      return { incomplete: true, pullRequests: [] }
    }
    for (const node of data.search.nodes) {
      const parsed = gqlPullRequestSchema.safeParse(node)
      if (parsed.success) pullRequests.push(parsed.data)
    }
    hasNext = data.search.pageInfo.hasNextPage
    cursor = data.search.pageInfo.endCursor
  }
  return { incomplete: false, pullRequests }
}
