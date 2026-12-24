// @vitest-environment node
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { CORE_REPOSITORY } from '@/contributors/score'
import type { ContributorGitHubClient, RepoFingerprint } from '@/sync/contributors/github'
import { syncContributors } from '@/sync/contributors'
import type { GitHubClient } from '@/sync/projects/github'
import { SYNC_CONTEXT } from '@/sync/write'

import statsFixture from '../fixtures/github-contributor-stats.json'
import prsFixture from '../fixtures/github-merged-prs.json'
import { resetTestDatabase } from '../helpers/testDatabase'

let payload: Payload

const NOW = new Date('2026-11-25T12:00:00Z')

const projectGithub: GitHubClient = {
  getPackageJson: async () => null,
  getRepo: async () => null,
  searchProjectRepos: async () => ({ incomplete: false, invalid: 0, repos: [], totalCount: 0 }),
}

const fakeGithub = (overrides: Partial<ContributorGitHubClient> = {}): ContributorGitHubClient => {
  let requests = 0
  return {
    getContributorStats: vi.fn(async () => {
      requests++
      return { kind: 'ok' as const, contributors: statsFixture as never }
    }),
    getFingerprints: vi.fn(async (fullNames: string[]) => {
      requests++
      return fullNames.map(
        (fullName): RepoFingerprint => ({
          fullName,
          headOid: 'abc123',
          mergedPrCount: 2,
          missing: false,
        }),
      )
    }),
    getMergedPullRequests: vi.fn(async () => {
      requests++
      return { incomplete: false, pullRequests: prsFixture as never }
    }),
    requestCount: () => requests,
    ...overrides,
  }
}

beforeAll(async () => {
  process.env.JOBS_AUTORUN = 'false'
  const [{ getPayload }, { default: config }] = await Promise.all([
    import('payload'),
    import('@/payload.config'),
  ])
  payload = await getPayload({ config })
  await resetTestDatabase(payload)

  await payload.create({
    collection: 'projects',
    context: SYNC_CONTEXT,
    data: {
      _status: 'published',
      description: 'Test plugin',
      fullName: 'acme/payload-plugin-demo',
      moderation: { status: 'published' },
      name: 'Demo plugin',
      origin: 'imported',
      ownerLogin: 'acme',
      ownerType: 'User',
      repositoryUrl: 'https://github.com/acme/payload-plugin-demo',
      slug: 'acme-payload-plugin-demo',
      type: 'plugin',
    },
    draft: false,
  })
  await payload.create({
    collection: 'projects',
    context: SYNC_CONTEXT,
    data: {
      _status: 'published',
      description: 'Test build',
      fullName: 'acme/payload-build-demo',
      moderation: { status: 'published' },
      name: 'Demo build',
      origin: 'imported',
      ownerLogin: 'acme',
      ownerType: 'User',
      repositoryUrl: 'https://github.com/acme/payload-build-demo',
      slug: 'acme-payload-build-demo',
      type: 'build',
    },
    draft: false,
  })
}, 60_000)

afterAll(async () => {
  await payload?.destroy()
})

describe('contributor sync', () => {
  it('creates contributors and contributions, then is a no-op when fingerprints are unchanged', async () => {
    const github = fakeGithub()
    const first = await syncContributors(payload, {
      github,
      now: NOW,
      pendingWaitMs: 0,
      projectGithub,
    })
    expect(first.status).toBe('success')
    expect(first.contributorsCreated).toBeGreaterThanOrEqual(2)
    expect(first.fullFetches).toBeGreaterThanOrEqual(1)

    const { docs: contributors } = await payload.find({
      collection: 'contributors',
      overrideAccess: false,
      pagination: false,
    })
    expect(contributors.map((c) => c.login)).toEqual(
      expect.arrayContaining(['alice', 'bob']),
    )
    expect(contributors.every((c) => !c.login.includes('[bot]'))).toBe(true)

    const { docs: repos } = await payload.find({
      collection: 'contribution-repositories',
      pagination: false,
    })
    expect(repos.some((r) => r.fullName === 'acme/payload-plugin-demo' && r.scope === 'ecosystem')).toBe(
      true,
    )
    expect(repos.some((r) => r.fullName === 'acme/payload-build-demo' && r.scope === 'ecosystem')).toBe(
      true,
    )
    expect(repos.some((r) => r.fullName === CORE_REPOSITORY && r.scope === 'core')).toBe(true)

    const statsCalls = (github.getContributorStats as ReturnType<typeof vi.fn>).mock.calls.length
    const second = await syncContributors(payload, {
      github,
      now: NOW,
      pendingWaitMs: 0,
      projectGithub,
    })
    expect(second.unchanged).toBeGreaterThanOrEqual(1)
    expect(second.changed).toBe(0)
    expect((github.getContributorStats as ReturnType<typeof vi.fn>).mock.calls.length).toBe(
      statsCalls,
    )
  })

  it('marks a missing repository without failing the whole run', async () => {
    const github = fakeGithub({
      getFingerprints: vi.fn(async (fullNames: string[]) =>
        fullNames.map((fullName) => ({
          fullName,
          headOid: fullName === CORE_REPOSITORY ? null : 'abc123',
          mergedPrCount: fullName === CORE_REPOSITORY ? null : 2,
          missing: fullName === CORE_REPOSITORY,
        })),
      ),
    })
    // Force a change on the plugin repo so something still syncs.
    const { docs } = await payload.find({
      collection: 'contribution-repositories',
      where: { fullName: { equals: 'acme/payload-plugin-demo' } },
    })
    if (docs[0]) {
      await payload.update({
        collection: 'contribution-repositories',
        context: SYNC_CONTEXT,
        data: { headOid: 'old' },
        id: docs[0].id,
        overrideAccess: true,
      })
    }
    const result = await syncContributors(payload, {
      github,
      now: NOW,
      pendingWaitMs: 0,
      projectGithub,
    })
    expect(result.reposMissing).toBeGreaterThanOrEqual(1)
    expect(result.status).toBe('partial')
  })

  it('keeps previous data when stats are pending', async () => {
    const github = fakeGithub({
      getContributorStats: vi.fn(async () => ({ kind: 'pending' as const })),
      getFingerprints: vi.fn(async (fullNames: string[]) =>
        fullNames.map((fullName) => ({
          fullName,
          headOid: 'changed-oid',
          mergedPrCount: 3,
          missing: false,
        })),
      ),
    })
    const result = await syncContributors(payload, {
      github,
      now: NOW,
      pendingWaitMs: 0,
      projectGithub,
    })
    expect(result.statsPending).toBeGreaterThanOrEqual(1)
    expect(result.status).toBe('partial')
    const { docs } = await payload.find({
      collection: 'contribution-repositories',
      where: { lastSyncStatus: { equals: 'pending' } },
    })
    expect(docs.length).toBeGreaterThanOrEqual(1)
    // Fingerprint must stay old so the next run retries.
    expect(docs[0]?.headOid).not.toBe('changed-oid')
  })
})
