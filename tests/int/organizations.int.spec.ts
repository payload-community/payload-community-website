// @vitest-environment node
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { MAX_ORGANIZATIONS_PER_USER } from '@/contributors/limit'
import type { User } from '@/payload-types'
import { SYNC_CONTEXT } from '@/sync/write'

import { resetTestDatabase, testUsers } from '../helpers/testDatabase'

let payload: Payload
const users = {} as Record<keyof typeof testUsers, User>

beforeAll(async () => {
  process.env.JOBS_AUTORUN = 'false'
  const [{ getPayload }, { default: config }] = await Promise.all([
    import('payload'),
    import('@/payload.config'),
  ])
  payload = await getPayload({ config })
  await resetTestDatabase(payload)
  for (const key of Object.keys(testUsers) as (keyof typeof testUsers)[]) {
    const { docs } = await payload.find({
      collection: 'users',
      where: { email: { equals: testUsers[key].email } },
    })
    users[key] = docs[0]
  }
}, 60_000)

afterAll(async () => {
  await payload?.destroy()
})

describe('organizations', () => {
  it('creates an organization with the owner as a member', async () => {
    const org = await payload.create({
      collection: 'organizations',
      data: { description: 'Acme Corp', name: 'Acme', slug: 'acme' } as never,
      user: users.user,
    })
    expect(org.owner).toBeTruthy()
    const ownerId = typeof org.owner === 'object' ? org.owner?.id : org.owner
    expect(String(ownerId)).toBe(String(users.user.id))

    const { docs: memberships } = await payload.find({
      collection: 'organization-members',
      where: { organization: { equals: org.id } },
    })
    expect(memberships).toHaveLength(1)
  })

  it('allows another user to join and leave', async () => {
    const { docs } = await payload.find({
      collection: 'organizations',
      where: { name: { equals: 'Acme' } },
    })
    const org = docs[0]!

    const membership = await payload.create({
      collection: 'organization-members',
      data: { organization: org.id } as never,
      user: users.moderator,
    })
    expect(
      String(typeof membership.user === 'object' ? membership.user?.id : membership.user),
    ).toBe(String(users.moderator.id))

    await payload.delete({
      collection: 'organization-members',
      id: membership.id,
      user: users.moderator,
    })
    const { totalDocs } = await payload.find({
      collection: 'organization-members',
      where: {
        and: [{ organization: { equals: org.id } }, { user: { equals: users.moderator.id } }],
      },
    })
    expect(totalDocs).toBe(0)
  })

  it('refuses a fourth membership', async () => {
    for (let i = 0; i < MAX_ORGANIZATIONS_PER_USER; i++) {
      const { totalDocs } = await payload.find({
        collection: 'organization-members',
        where: { user: { equals: users.admin.id } },
      })
      if (totalDocs >= MAX_ORGANIZATIONS_PER_USER) break
      await payload.create({
        collection: 'organizations',
        data: { name: `Limit Org ${i}`, slug: `limit-org-${i}` } as never,
        user: users.admin,
      })
    }
    await expect(
      payload.create({
        collection: 'organizations',
        data: { name: 'One Too Many', slug: 'one-too-many' } as never,
        user: users.admin,
      }),
    ).rejects.toThrow(/organizations/i)
  })

  it('prevents the owner from leaving', async () => {
    const { docs } = await payload.find({
      collection: 'organizations',
      where: { name: { equals: 'Acme' } },
    })
    const org = docs[0]!
    const { docs: memberships } = await payload.find({
      collection: 'organization-members',
      where: {
        and: [{ organization: { equals: org.id } }, { user: { equals: users.user.id } }],
      },
    })
    await expect(
      payload.delete({
        collection: 'organization-members',
        id: memberships[0]!.id,
        user: users.user,
      }),
    ).rejects.toThrow(/owner/i)
  })

  it('relinks a contributor when GitHub is connected', async () => {
    await payload.create({
      collection: 'contributors',
      context: SYNC_CONTEXT,
      data: {
        avatarUrl: 'https://avatars.githubusercontent.com/u/99',
        githubId: '99',
        login: 'test-user-gh',
      },
      overrideAccess: true,
    })
    await payload.update({
      collection: 'users',
      data: { githubId: '99', githubLogin: 'test-user-gh' },
      id: users.user.id,
      overrideAccess: true,
    })
    const { docs } = await payload.find({
      collection: 'contributors',
      where: { githubId: { equals: '99' } },
    })
    expect(docs[0]?.isMember).toBe(true)
    expect(docs[0]?.organizations?.length).toBeGreaterThanOrEqual(1)
  })
})
