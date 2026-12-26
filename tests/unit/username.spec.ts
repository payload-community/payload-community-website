import { describe, expect, it } from 'vitest'

import {
  isValidUsername,
  normalizeUsername,
  profileHandle,
  profilePath,
  usernameProblem,
} from '@/users/username'

describe('username helpers', () => {
  it('normalizes blanks and case', () => {
    expect(normalizeUsername('  OctoCat ')).toBe('octocat')
    expect(normalizeUsername('')).toBeNull()
    expect(normalizeUsername(null)).toBeNull()
  })

  it('accepts GitHub-style handles and rejects ids', () => {
    expect(isValidUsername('octocat')).toBe(true)
    expect(isValidUsername('a')).toBe(false)
    expect(usernameProblem('aaaaaaaaaaaaaaaaaaaaaaaa')).toMatch(/account id/)
    expect(isValidUsername('-bad')).toBe(false)
  })

  it('builds profile paths from username, login, then id', () => {
    expect(profileHandle({ id: 'abc', username: 'uma' })).toBe('uma')
    expect(profileHandle({ githubLogin: 'hubot', id: 'abc' })).toBe('hubot')
    expect(profileHandle({ id: 'abc', login: 'e2e-contributor' })).toBe('e2e-contributor')
    expect(profilePath({ id: 'abc123' })).toBe('/u/abc123')
  })
})
