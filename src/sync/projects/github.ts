import type { Payload } from 'payload'
import { z } from 'zod'

import type { ProjectType } from '@/collections/Projects'

import { createOctokit, isNotFound, splitFullName } from '../github'

/** Topic searches in type-priority order: plugin wins over build, build wins over example. */
export const PROJECT_SEARCHES = [
  { query: 'topic:payload-plugin fork:true', type: 'plugin' },
  { query: 'topic:payload-build fork:true', type: 'build' },
  { query: 'topic:payload-example fork:true', type: 'example' },
] as const satisfies readonly { query: string; type: ProjectType }[]

/** GitHub returns at most this many results per search (spec §11.2, T4). */
export const SEARCH_RESULT_CAP = 1000

export const repoSchema = z.object({
  archived: z.boolean(),
  created_at: z.string(),
  description: z.string().nullish(),
  fork: z.boolean(),
  forks_count: z.number(),
  full_name: z.string(),
  homepage: z.string().nullish(),
  html_url: z.string(),
  license: z.object({ spdx_id: z.string().nullish() }).nullish(),
  name: z.string(),
  owner: z
    .object({
      avatar_url: z.string().nullish(),
      login: z.string().nullish(),
      type: z.string().nullish(),
    })
    .nullish(),
  pushed_at: z.string().nullish(),
  stargazers_count: z.number(),
  topics: z.array(z.string()).nullish(),
})

export type GitHubRepo = z.infer<typeof repoSchema>
export type TypedGitHubRepo = GitHubRepo & { projectType: ProjectType }

export type SearchResult = {
  /** True when GitHub reported incomplete results or more results than it returns. */
  incomplete: boolean
  invalid: number
  repos: TypedGitHubRepo[]
  totalCount: number
}

/** The GitHub calls the project sync needs; tests pass a fake. */
export interface GitHubClient {
  getPackageJson(fullName: string): Promise<unknown | null>
  getRepo(fullName: string): Promise<GitHubRepo | null>
  searchProjectRepos(): Promise<SearchResult>
}

const parseSearchItems = (items: unknown[]): { invalid: number; repos: GitHubRepo[] } => {
  const repos: GitHubRepo[] = []
  let invalid = 0
  for (const item of items) {
    const parsed = repoSchema.safeParse(item)
    if (parsed.success) repos.push(parsed.data)
    else invalid++
  }
  return { invalid, repos }
}

export function createGitHubClient(
  token: string | undefined,
  logger: Payload['logger'],
): GitHubClient {
  const octokit = createOctokit(token, logger)

  const searchTopic = async (query: string): Promise<SearchResult> => {
    let totalCount = 0
    let incomplete = false
    const items = await octokit.paginate(
      octokit.rest.search.repos,
      { per_page: 100, q: query, sort: 'updated' },
      (response) => {
        const data = response.data as unknown as {
          incomplete_results?: boolean
          total_count?: number
        }
        totalCount = data.total_count ?? totalCount
        incomplete ||= Boolean(data.incomplete_results)
        return response.data as unknown as unknown[]
      },
    )
    const { invalid, repos } = parseSearchItems(items)
    return {
      incomplete: incomplete || totalCount > SEARCH_RESULT_CAP,
      invalid,
      repos: repos.map((repo) => ({ ...repo, projectType: 'plugin' })),
      totalCount,
    }
  }

  return {
    async getPackageJson(fullName) {
      try {
        const { data } = await octokit.rest.repos.getContent({
          ...splitFullName(fullName),
          path: 'package.json',
        })
        if (Array.isArray(data) || data.type !== 'file' || !('content' in data)) return null
        return JSON.parse(Buffer.from(data.content, 'base64').toString('utf8'))
      } catch (err) {
        if (isNotFound(err) || err instanceof SyntaxError) return null
        throw err
      }
    },
    async getRepo(fullName) {
      try {
        const { data } = await octokit.rest.repos.get(splitFullName(fullName))
        return repoSchema.parse(data)
      } catch (err) {
        if (isNotFound(err)) return null
        throw err
      }
    },
    async searchProjectRepos() {
      const byName = new Map<string, TypedGitHubRepo>()
      let incomplete = false
      let invalid = 0
      let totalCount = 0
      for (const search of PROJECT_SEARCHES) {
        const result = await searchTopic(search.query)
        incomplete ||= result.incomplete
        invalid += result.invalid
        totalCount += result.totalCount
        for (const repo of result.repos) {
          const key = repo.full_name.toLowerCase()
          if (!byName.has(key)) byName.set(key, { ...repo, projectType: search.type })
        }
      }
      return { incomplete, invalid, repos: [...byName.values()], totalCount }
    },
  }
}
