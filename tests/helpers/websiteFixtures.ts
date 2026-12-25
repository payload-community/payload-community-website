import type { Payload } from 'payload'

import { markdownToLexical, SEED_CONTEXT } from '../../src/seed'
import { PAYLOAD_BLOG_SOURCE } from '../../src/seed/content'

/** Website entries the E2E tests read; the admin is the author so the regular user's pending slots stay free. */
export const fixtures = {
  build: { name: 'E2E build', slug: 'example-payload-e2e-build' },
  example: { name: 'E2E example', slug: 'example-payload-e2e-example' },
  contributor: { githubId: '4242', login: 'e2e-contributor' },
  importedPlugin: {
    fullName: 'e2e-owner/payload-plugin-imported',
    name: 'payload-plugin-imported',
    stars: 99,
  },
  importedPost: { title: 'E2E imported post', url: 'https://example.com/posts/e2e-imported' },
  organization: { name: 'E2E Org', slug: 'e2e-org' },
  organizationGithub: {
    githubLogin: 'e2e-github-org',
    name: 'e2e-github-org',
    slug: 'e2e-github-org',
  },
  organizationLow: { name: 'E2E Low Org', slug: 'e2e-low-org' },
  pendingResource: { slug: 'e2e-pending-resource', title: 'E2E pending resource' },
  plugin: {
    name: 'E2E manual plugin',
    npmPackage: 'payload-plugin-e2e',
    slug: 'e2e-manual-plugin',
  },
  post: { slug: 'e2e-community-post', title: 'E2E community post' },
  resource: { slug: 'e2e-resource', title: 'E2E resource' },
  video: { slug: 'e2e-video-resource', title: 'E2E video resource' },
} as const

export async function createWebsiteFixtures(
  payload: Payload,
  { adminId, memberId }: { adminId: string; memberId: string },
): Promise<void> {
  const authorId = adminId
  const context = SEED_CONTEXT
  const now = new Date().toISOString()
  const state = (status: 'pending' | 'published') => ({
    _status: status === 'published' ? ('published' as const) : ('draft' as const),
    createdBy: authorId,
    moderation: {
      moderatedAt: status === 'published' ? now : null,
      moderatedBy: status === 'published' ? authorId : null,
      status,
      submittedAt: now,
    },
  })

  const { docs: sources } = await payload.find({
    collection: 'post-sources',
    depth: 0,
    limit: 1,
    where: { endpoint: { equals: PAYLOAD_BLOG_SOURCE.endpoint } },
  })

  await payload.create({
    collection: 'posts',
    context,
    data: {
      ...state('published'),
      content: await markdownToLexical(payload, 'Written for the **E2E** website tests.'),
      date: now,
      origin: 'community',
      slug: fixtures.post.slug,
      summary: 'A community post for the E2E tests.',
      tags: ['Guides'],
      title: fixtures.post.title,
    },
  })
  await payload.create({
    collection: 'posts',
    context,
    data: {
      ...state('published'),
      date: now,
      externalId: 'e2e-imported',
      origin: 'imported',
      slug: 'e2e-imported-post',
      source: sources[0]?.id,
      summary: 'An imported post for the E2E tests.',
      tags: ['Releases'],
      title: fixtures.importedPost.title,
      url: fixtures.importedPost.url,
    },
  })

  for (const [entry, status, type] of [
    [fixtures.resource, 'published', 'docs'],
    [fixtures.video, 'published', 'video'],
    [fixtures.pendingResource, 'pending', 'docs'],
  ] as const) {
    await payload.create({
      collection: 'resources',
      context,
      data: {
        ...state(status),
        description: `${entry.title} for the E2E tests.`,
        origin: 'community',
        slug: entry.slug,
        tags: ['e2e'],
        title: entry.title,
        type,
        url: `https://example.com/resources/${entry.slug}`,
      },
    })
  }

  await payload.create({
    collection: 'projects',
    context,
    data: {
      ...state('published'),
      description: 'A manually added plugin for the E2E tests.',
      name: fixtures.plugin.name,
      npmPackage: fixtures.plugin.npmPackage,
      origin: 'manual',
      slug: fixtures.plugin.slug,
      type: 'plugin',
    },
  })
  await payload.create({
    collection: 'projects',
    context,
    data: {
      ...state('published'),
      description: 'An imported plugin for the E2E tests.',
      fullName: fixtures.importedPlugin.fullName,
      lastPushedAt: now,
      name: fixtures.importedPlugin.name,
      origin: 'imported',
      repositoryUrl: `https://github.com/${fixtures.importedPlugin.fullName}`,
      stars: fixtures.importedPlugin.stars,
      topics: ['payload-plugin'],
      type: 'plugin',
    },
  })

  await payload.create({
    collection: 'projects',
    context,
    data: {
      ...state('published'),
      description: 'A build for the E2E tests.',
      name: fixtures.build.name,
      origin: 'manual',
      repositoryUrl: 'https://github.com/example/payload-e2e-build',
      slug: fixtures.build.slug,
      type: 'build',
    },
  })

  await payload.create({
    collection: 'projects',
    context,
    data: {
      ...state('published'),
      description: 'An example project for the E2E tests.',
      name: fixtures.example.name,
      origin: 'manual',
      repositoryUrl: 'https://github.com/example/payload-e2e-example',
      slug: fixtures.example.slug,
      type: 'example',
    },
  })

  // Link the contributor to the admin before creating orgs so membership rating
  // recompute picks up the ecosystem score.
  const contributor = await payload.create({
    collection: 'contributors',
    context,
    data: {
      avatarUrl: `https://avatars.githubusercontent.com/u/${fixtures.contributor.githubId}`,
      githubId: fixtures.contributor.githubId,
      isMember: true,
      login: fixtures.contributor.login,
      stats: {
        ecosystem: {
          all: { commits: 10, projects: 1, pullRequests: 2, reviews: 1, score: 22 },
          m1: { commits: 2, projects: 1, pullRequests: 1, reviews: 0, score: 7 },
          m3: { commits: 5, projects: 1, pullRequests: 1, reviews: 1, score: 12 },
          w1: { commits: 1, projects: 1, pullRequests: 0, reviews: 0, score: 1 },
          y1: { commits: 10, projects: 1, pullRequests: 2, reviews: 1, score: 22 },
        },
      },
      user: authorId,
    },
  })

  const org = await payload.create({
    collection: 'organizations',
    context,
    data: {
      description: 'An organization for the E2E tests.',
      name: fixtures.organization.name,
      owner: authorId,
      slug: fixtures.organization.slug,
    } as never,
    overrideAccess: true,
  })
  // Owner membership is created by the organization afterChange hook.

  // Owned by a member with no linked contributor.
  const orgLow = await payload.create({
    collection: 'organizations',
    context,
    data: {
      description: 'A lower-rated organization for order checks.',
      name: fixtures.organizationLow.name,
      owner: memberId,
      slug: fixtures.organizationLow.slug,
    } as never,
    overrideAccess: true,
  })

  // Membership hooks may recompute before contributor stats are visible; pin ratings for E2E order.
  await payload.update({
    collection: 'organizations',
    context,
    data: { rating: { all: 22, m1: 7, m3: 12, w1: 1, y1: 22 } },
    id: org.id,
    overrideAccess: true,
  })
  await payload.update({
    collection: 'organizations',
    context,
    data: { rating: { all: 1, m1: 0, m3: 0, w1: 0, y1: 1 } },
    id: orgLow.id,
    overrideAccess: true,
  })

  await payload.update({
    collection: 'contributors',
    context,
    data: { organizations: [org.id] },
    id: contributor.id,
    overrideAccess: true,
  })

  const githubOrg = await payload.create({
    collection: 'organizations',
    context,
    data: {
      contributorCount: 1,
      description: 'An imported GitHub organization for the E2E tests.',
      githubLogin: fixtures.organizationGithub.githubLogin,
      githubOwnerType: 'Organization',
      name: fixtures.organizationGithub.name,
      origin: 'imported',
      rating: { all: 7, m1: 7, m3: 7, w1: 0, y1: 7 },
      slug: fixtures.organizationGithub.slug,
    } as never,
    overrideAccess: true,
  })
  const githubPlugin = await payload.create({
    collection: 'projects',
    context,
    data: {
      ...state('published'),
      description: 'Plugin owned by the E2E GitHub organization.',
      fullName: `${fixtures.organizationGithub.githubLogin}/payload-plugin-e2e-org`,
      name: 'payload-plugin-e2e-org',
      origin: 'imported',
      ownerLogin: fixtures.organizationGithub.githubLogin,
      ownerType: 'Organization',
      repositoryUrl: `https://github.com/${fixtures.organizationGithub.githubLogin}/payload-plugin-e2e-org`,
      slug: 'e2e-github-org-plugin',
      type: 'plugin',
    },
  })
  const githubRepo = await payload.create({
    collection: 'contribution-repositories',
    context,
    data: {
      fullName: `${fixtures.organizationGithub.githubLogin}/payload-plugin-e2e-org`,
      organization: githubOrg.id,
      project: githubPlugin.id,
      scope: 'ecosystem',
    },
    overrideAccess: true,
  })
  await payload.create({
    collection: 'contributions',
    context,
    data: {
      contributor: contributor.id,
      project: githubPlugin.id,
      repository: githubRepo.id,
      scope: 'ecosystem',
      totals: {
        all: { commits: 2, pullRequests: 1, reviews: 0, score: 7 },
        m1: { commits: 2, pullRequests: 1, reviews: 0, score: 7 },
        m3: { commits: 2, pullRequests: 1, reviews: 0, score: 7 },
        w1: { commits: 0, pullRequests: 0, reviews: 0, score: 0 },
        y1: { commits: 2, pullRequests: 1, reviews: 0, score: 7 },
      },
    },
    overrideAccess: true,
  })
  await payload.update({
    collection: 'contributors',
    context,
    data: { organizations: [org.id, githubOrg.id] },
    id: contributor.id,
    overrideAccess: true,
  })
}
