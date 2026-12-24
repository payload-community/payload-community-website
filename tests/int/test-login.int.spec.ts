// @vitest-environment node
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { createTestLoginSession, TestLoginError } from '@/auth/testLogin'
import { SEED_CONTEXT } from '@/seed'

import { resetTestDatabase, testUsers } from '../helpers/testDatabase'

let payload: Payload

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

describe('createTestLoginSession', () => {
  it('mints a session for a verified user who has no usable password login', async () => {
    const email = `oauth-${Date.now()}@example.com`
    await payload.create({
      collection: 'users',
      context: SEED_CONTEXT,
      data: {
        _verified: true,
        email,
        name: 'OAuth Only',
        password: 'unused-random-password-value',
      },
      overrideAccess: true,
    })

    const session = await createTestLoginSession(payload, email)
    expect(session.user.email).toBe(email)
    expect(session.token).toBeTruthy()
    expect(session.cookie).toContain('payload-token=')

    const { user } = await payload.auth({
      headers: new Headers({ Authorization: `JWT ${session.token}` }),
    })
    expect(user?.email).toBe(email)
  })

  it('mints a session for a seed account', async () => {
    const session = await createTestLoginSession(payload, testUsers.user.email)
    const { user } = await payload.auth({
      headers: new Headers({ Authorization: `JWT ${session.token}` }),
    })
    expect(user?.email).toBe(testUsers.user.email)
  })

  it('refuses an unverified user', async () => {
    const email = `unverified-${Date.now()}@example.com`
    await payload.create({
      collection: 'users',
      data: { email, name: 'Unverified', password: 'unverified-password' },
      disableVerificationEmail: true,
      overrideAccess: true,
    })

    await expect(createTestLoginSession(payload, email)).rejects.toBeInstanceOf(TestLoginError)
  })
})
