// @vitest-environment node
import { describe, expect, it } from 'vitest'

import {
  applyCommitStats,
  applyPullRequestWeeks,
  weeksFromPullRequests,
  type PersonBuckets,
} from '@/sync/contributors/aggregate'
import { isBotAuthor, type MergedPullRequest, type StatsContributor } from '@/sync/contributors/github'

import statsFixture from '../fixtures/github-contributor-stats.json'
import prsFixture from '../fixtures/github-merged-prs.json'

describe('isBotAuthor', () => {
  it('drops bots and missing authors', () => {
    expect(isBotAuthor(null)).toBe(true)
    expect(isBotAuthor({ __typename: 'Bot', login: 'x' })).toBe(true)
    expect(isBotAuthor({ login: 'dependabot[bot]', type: 'User' })).toBe(true)
    expect(isBotAuthor({ __typename: 'User', login: 'alice' })).toBe(false)
  })
})

describe('applyCommitStats', () => {
  it('stores weekly commits and skips bots', () => {
    const buckets: PersonBuckets = new Map()
    applyCommitStats(buckets, statsFixture as StatsContributor[])
    expect([...buckets.keys()].sort()).toEqual(['1', '2'])
    expect(buckets.get('1')?.weeks.map((w) => w.c)).toEqual([2, 3])
    expect(buckets.get('2')?.login).toBe('bob')
  })
})

describe('weeksFromPullRequests', () => {
  it('counts PRs and reviews once, skipping the author reviewing themselves and bots', () => {
    const buckets = weeksFromPullRequests(prsFixture as MergedPullRequest[])
    expect([...buckets.keys()].sort()).toEqual(['1', '2'])
    const alice = buckets.get('1')!
    const bob = buckets.get('2')!
    expect(alice.weeks.some((w) => w.p === 1)).toBe(true)
    expect(bob.weeks.some((w) => w.r === 1)).toBe(true)
    // alice's self-review must not count
    expect(alice.weeks.every((w) => w.r === 0)).toBe(true)
  })
})

describe('applyPullRequestWeeks', () => {
  it('replaces PR/review counts from a cutoff without wiping older weeks', () => {
    const buckets: PersonBuckets = new Map([
      [
        '1',
        {
          avatarUrl: '',
          login: 'alice',
          weeks: [
            { c: 1, p: 9, r: 9, w: '2026-11-01' },
            { c: 2, p: 1, r: 0, w: '2026-11-22' },
          ],
        },
      ],
    ])
    const updates: PersonBuckets = new Map([
      [
        '1',
        {
          avatarUrl: '',
          login: 'alice',
          weeks: [{ c: 0, p: 2, r: 1, w: '2026-11-22' }],
        },
      ],
    ])
    applyPullRequestWeeks(buckets, updates, '2026-11-15')
    expect(buckets.get('1')?.weeks).toEqual([
      { c: 1, p: 9, r: 9, w: '2026-11-01' },
      { c: 2, p: 2, r: 1, w: '2026-11-22' },
    ])
  })
})
