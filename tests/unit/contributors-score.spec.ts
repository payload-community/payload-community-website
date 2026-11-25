// @vitest-environment node
import { describe, expect, it } from 'vitest'

import {
  allPeriodTotals,
  mergeWeeks,
  replaceWeeksFrom,
  scoreOf,
  weekInPeriod,
  weekStart,
  weekStartIso,
  windowStart,
  type WeekCounts,
} from '@/contributors/score'

describe('scoreOf', () => {
  it('weights commits, PRs and reviews', () => {
    expect(scoreOf(10, 2, 3)).toBe(10 * 1 + 2 * 5 + 3 * 2)
  })
})

describe('weekStart', () => {
  it('returns the Sunday of the week in UTC', () => {
    // Wednesday 2026-11-25
    expect(weekStartIso(new Date('2026-11-25T15:00:00Z'))).toBe('2026-11-22')
    // Sunday itself
    expect(weekStartIso(new Date('2026-11-22T00:00:00Z'))).toBe('2026-11-22')
    // Saturday
    expect(weekStartIso(new Date('2026-11-28T23:59:59Z'))).toBe('2026-11-22')
  })
})

describe('windowStart / weekInPeriod', () => {
  const wednesday = new Date('2026-11-25T12:00:00Z') // week starts 2026-11-22
  const sunday = new Date('2026-11-22T00:00:00Z')
  const saturday = new Date('2026-11-28T12:00:00Z')

  it('includes the unfinished current week for w1', () => {
    // Last 7 days from Wednesday → cutoff 2026-11-18 → week start 2026-11-15
    expect(windowStart('w1', wednesday)?.toISOString().slice(0, 10)).toBe('2026-11-15')
    expect(weekInPeriod('2026-11-15', 'w1', wednesday)).toBe(true)
    expect(weekInPeriod('2026-11-22', 'w1', wednesday)).toBe(true)
    expect(weekInPeriod('2026-11-08', 'w1', wednesday)).toBe(false)
  })

  it('on a Sunday, w1 still reaches into the previous week', () => {
    expect(windowStart('w1', sunday)?.toISOString().slice(0, 10)).toBe('2026-11-15')
  })

  it('on a Saturday, w1 covers two calendar weeks', () => {
    expect(windowStart('w1', saturday)?.toISOString().slice(0, 10)).toBe('2026-11-15')
  })

  it('m1 / m3 / y1 use 30 / 91 / 365 days', () => {
    expect(windowStart('m1', wednesday)?.toISOString().slice(0, 10)).toBe(
      weekStart(new Date(wednesday.getTime() - 30 * 86400000)).toISOString().slice(0, 10),
    )
    expect(windowStart('m3', wednesday)?.toISOString().slice(0, 10)).toBe(
      weekStart(new Date(wednesday.getTime() - 91 * 86400000)).toISOString().slice(0, 10),
    )
    expect(windowStart('y1', wednesday)?.toISOString().slice(0, 10)).toBe(
      weekStart(new Date(wednesday.getTime() - 365 * 86400000)).toISOString().slice(0, 10),
    )
  })

  it('all includes every week', () => {
    expect(windowStart('all', wednesday)).toBeNull()
    expect(weekInPeriod('2000-01-02', 'all', wednesday)).toBe(true)
  })
})

describe('allPeriodTotals', () => {
  const now = new Date('2026-11-25T12:00:00Z')
  const weeks: WeekCounts[] = [
    { w: '2026-11-22', c: 1, p: 1, r: 0 }, // current week
    { w: '2026-11-15', c: 2, p: 0, r: 1 }, // previous week (in w1 and m1)
    { w: '2026-11-01', c: 5, p: 0, r: 0 }, // in m1 (cutoff ~2026-10-25)
    { w: '2025-11-23', c: 10, p: 0, r: 0 }, // ~1 year ago
    { w: '2020-01-05', c: 100, p: 0, r: 0 },
  ]

  it('sums each period independently', () => {
    const totals = allPeriodTotals(weeks, now)
    expect(totals.w1).toEqual({ commits: 3, pullRequests: 1, reviews: 1, score: 3 + 5 + 2 })
    expect(totals.m1.commits).toBe(1 + 2 + 5)
    expect(totals.all.commits).toBe(1 + 2 + 5 + 10 + 100)
    expect(totals.y1.commits).toBeLessThan(totals.all.commits)
  })
})

describe('mergeWeeks / replaceWeeksFrom', () => {
  it('merges and drops empty weeks', () => {
    const merged = mergeWeeks(
      [
        { w: '2026-11-01', c: 1, p: 0, r: 0 },
        { w: '2026-11-08', c: 2, p: 0, r: 0 },
      ],
      [{ w: '2026-11-08', c: 0, p: 3, r: 1 }],
      ['p', 'r'],
    )
    expect(merged).toEqual([
      { w: '2026-11-01', c: 1, p: 0, r: 0 },
      { w: '2026-11-08', c: 2, p: 3, r: 1 },
    ])
  })

  it('replaces PR/review counts from a cutoff without touching older weeks', () => {
    const existing: WeekCounts[] = [
      { w: '2026-11-01', c: 1, p: 9, r: 9 },
      { w: '2026-11-08', c: 2, p: 1, r: 1 },
      { w: '2026-11-15', c: 3, p: 1, r: 0 },
    ]
    const result = replaceWeeksFrom(
      existing,
      [{ w: '2026-11-15', c: 0, p: 4, r: 2 }],
      '2026-11-08',
      ['p', 'r'],
    )
    expect(result).toEqual([
      { w: '2026-11-01', c: 1, p: 9, r: 9 },
      { w: '2026-11-08', c: 2, p: 0, r: 0 },
      { w: '2026-11-15', c: 3, p: 4, r: 2 },
    ])
  })
})
