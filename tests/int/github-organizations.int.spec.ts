// @vitest-environment node
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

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

const fakeGithub = (): ContributorGitHubClient => {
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
}, 60_000)

afterAll(async () => {
  await payload?.destroy()
})

describe('GitHub organization sync', () => {
  it('creates organizations for GitHub Organization owners and skips personal accounts', async () => {
    await payload.create({
      collection: 'projects',
      context: SYNC_CONTEXT,
      data: {
        _status: 'published',
        description: 'Org plugin',
        fullName: 'extantape/payload-plugin-playlists',
        moderation: { status: 'published' },
        name: 'Playlists',
        origin: 'imported',
        ownerLogin: 'extantape',
        ownerType: 'Organization',
        repositoryUrl: 'https://github.com/extantape/payload-plugin-playlists',
        slug: 'extantape-payload-plugin-playlists',
        type: 'plugin',
      },
      draft: false,
    })
    await payload.create({
      collection: 'projects',
      context: SYNC_CONTEXT,
      data: {
        _status: 'published',
        description: 'Personal plugin',
        fullName: 'klnap/payload-plugin-personal',
        moderation: { status: 'published' },
        name: 'Personal',
        origin: 'imported',
        ownerLogin: 'klnap',
        ownerType: 'User',
        repositoryUrl: 'https://github.com/klnap/payload-plugin-personal',
        slug: 'klnap-payload-plugin-personal',
        type: 'plugin',
      },
      draft: false,
    })
    await payload.create({
      collection: 'projects',
      context: SYNC_CONTEXT,
      data: {
        _status: 'published',
        description: 'Org build',
        fullName: 'buildorg/payload-build-demo',
        moderation: { status: 'published' },
        name: 'Demo build',
        origin: 'imported',
        ownerLogin: 'buildorg',
        ownerType: 'Organization',
        repositoryUrl: 'https://github.com/buildorg/payload-build-demo',
        slug: 'buildorg-payload-build-demo',
        type: 'build',
      },
      draft: false,
    })

    const result = await syncContributors(payload, {
      github: fakeGithub(),
      now: NOW,
      pendingWaitMs: 0,
      projectGithub,
    })
    expect(result.status).toBe('success')

    const { docs: orgs } = await payload.find({
      collection: 'organizations',
      overrideAccess: true,
      pagination: false,
      where: { githubLogin: { equals: 'extantape' } },
    })
    expect(orgs).toHaveLength(1)
    expect(orgs[0]?.origin).toBe('imported')
    expect(orgs[0]?.githubOwnerType).toBe('Organization')
    expect(orgs[0]?.owner).toBeFalsy()

    const { docs: personalOrgs } = await payload.find({
      collection: 'organizations',
      overrideAccess: true,
      where: { githubLogin: { equals: 'klnap' } },
    })
    expect(personalOrgs).toHaveLength(0)

    const { docs: contributors } = await payload.find({
      collection: 'contributors',
      pagination: false,
      where: { login: { equals: 'alice' } },
    })
    const orgIds = (contributors[0]?.organizations ?? []).map((org) =>
      typeof org === 'object' ? org.id : org,
    )
    expect(orgIds).toContain(orgs[0]?.id)
    expect(orgs[0]?.rating?.all).toBeGreaterThan(0)
    expect(orgs[0]?.contributorCount).toBeGreaterThan(0)

    const { docs: buildOrgs } = await payload.find({
      collection: 'organizations',
      overrideAccess: true,
      where: { githubLogin: { equals: 'buildorg' } },
    })
    expect(buildOrgs).toHaveLength(1)
  })

  it('adopts a manual organization with the same GitHub login', async () => {
    await payload.create({
      collection: 'organizations',
      context: SYNC_CONTEXT,
      data: {
        description: 'Community page for the GitHub org.',
        githubLogin: 'payloadcms',
        name: 'Payload CMS',
        origin: 'manual',
        slug: 'payload-cms',
      },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'projects',
      context: SYNC_CONTEXT,
      data: {
        _status: 'published',
        description: 'Official plugin',
        fullName: 'payloadcms/plugin-cloud-storage',
        moderation: { status: 'published' },
        name: 'Cloud storage',
        origin: 'imported',
        ownerLogin: 'payloadcms',
        ownerType: 'Organization',
        repositoryUrl: 'https://github.com/payloadcms/plugin-cloud-storage',
        slug: 'payloadcms-plugin-cloud-storage',
        type: 'plugin',
      },
      draft: false,
    })

    await syncContributors(payload, {
      github: fakeGithub(),
      now: NOW,
      pendingWaitMs: 0,
      projectGithub,
    })

    const { docs } = await payload.find({
      collection: 'organizations',
      where: { githubLogin: { equals: 'payloadcms' } },
    })
    expect(docs).toHaveLength(1)
    expect(docs[0]?.name).toBe('Payload CMS')
    expect(docs[0]?.description).toBe('Community page for the GitHub org.')
    expect(docs[0]?.origin).toBe('manual')
    expect(docs[0]?.githubOwnerType).toBe('Organization')
  })
})
