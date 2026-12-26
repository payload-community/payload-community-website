// @vitest-environment node
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { User } from '@/payload-types'

import { resetTestDatabase, testUsers } from '../helpers/testDatabase'
import { fixtures } from '../helpers/websiteFixtures'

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

describe('public profiles', () => {
  it('lets anonymous visitors read public user fields and hides email', async () => {
    const { docs } = await payload.find({
      collection: 'users',
      overrideAccess: false,
      where: { id: { equals: users.user.id } },
    })
    expect(docs).toHaveLength(1)
    expect(docs[0].name).toBe('Uma User')
    expect(docs[0].email).toBeUndefined()
    expect(docs[0].roles).toBeUndefined()
  })

  it('lets a user set a username and rejects a taken handle', async () => {
    const updated = await payload.update({
      collection: 'users',
      data: { username: 'Uma-User' },
      id: users.user.id,
      overrideAccess: false,
      user: users.user,
    })
    expect(updated.username).toBe('uma-user')

    await expect(
      payload.update({
        collection: 'users',
        data: { username: 'uma-user' },
        id: users.moderator.id,
        overrideAccess: false,
        user: users.moderator,
      }),
    ).rejects.toThrow()
  })

  it('reserves a contributor GitHub login for that person', async () => {
    await expect(
      payload.update({
        collection: 'users',
        data: { username: fixtures.contributor.login },
        id: users.user.id,
        overrideAccess: false,
        user: users.user,
      }),
    ).rejects.toThrow()
  })
})
