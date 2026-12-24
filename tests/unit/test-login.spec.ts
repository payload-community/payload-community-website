import { describe, expect, it } from 'vitest'

import {
  firstAdminEmail,
  isTestLoginEnabled,
  testLoginSecretMatches,
  testLoginSecretsEqual,
  testLoginUrl,
} from '@/auth/testLogin'

describe('test login gate', () => {
  it('is enabled only when the flag and a secret are both set', () => {
    expect(isTestLoginEnabled({})).toBe(false)
    expect(isTestLoginEnabled({ TEST_LOGIN: 'true' })).toBe(false)
    expect(isTestLoginEnabled({ TEST_LOGIN_SECRET: 'secret' })).toBe(false)
    expect(isTestLoginEnabled({ TEST_LOGIN: 'false', TEST_LOGIN_SECRET: 'secret' })).toBe(false)
    expect(isTestLoginEnabled({ TEST_LOGIN: 'true', TEST_LOGIN_SECRET: 'secret' })).toBe(true)
  })

  it('matches the secret in constant time and rejects missing or wrong values', () => {
    const env = { TEST_LOGIN: 'true', TEST_LOGIN_SECRET: 'correct-secret' }
    expect(testLoginSecretsEqual('correct-secret', 'correct-secret')).toBe(true)
    expect(testLoginSecretsEqual('wrong-secret!!', 'correct-secret')).toBe(false)
    expect(testLoginSecretMatches('correct-secret', env)).toBe(true)
    expect(testLoginSecretMatches('wrong', env)).toBe(false)
    expect(testLoginSecretMatches(null, env)).toBe(false)
    expect(testLoginSecretMatches('correct-secret', { TEST_LOGIN: 'true' })).toBe(false)
  })

  it('reads the first ADMIN_EMAILS address', () => {
    expect(firstAdminEmail({})).toBeUndefined()
    expect(firstAdminEmail({ ADMIN_EMAILS: ' Ada@Example.com, other@example.com ' })).toBe(
      'ada@example.com',
    )
  })

  it('builds a listing or direct login URL with the secret', () => {
    expect(
      testLoginUrl({ baseUrl: 'https://plc.ddev.site', secret: 's ecret' }),
    ).toBe('https://plc.ddev.site/test/login?secret=s+ecret')
    expect(
      testLoginUrl({
        baseUrl: 'https://plc.ddev.site',
        email: 'User@Example.com',
        next: '/account',
        secret: 'abc',
      }),
    ).toBe('https://plc.ddev.site/test/login?secret=abc&email=user%40example.com&next=%2Faccount')
  })
})
