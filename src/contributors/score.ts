/** Contribution scoring, week bucketing and period windows (ADR-035). */

export const WEIGHTS = {
  commits: 1,
  pullRequests: 5,
  reviews: 2,
} as const

/** Internal period keys used in stored totals. */
export const PERIODS = ['w1', 'm1', 'm3', 'y1', 'all'] as const
export type Period = (typeof PERIODS)[number]

/** URL / UI period keys (same set with a friendlier spelling). */
export const PERIOD_PARAMS = ['1w', '1m', '3m', '1y', 'all'] as const
export type PeriodParam = (typeof PERIOD_PARAMS)[number]

export const DEFAULT_PERIOD_PARAM: PeriodParam = '1y'

const PARAM_TO_PERIOD: Record<PeriodParam, Period> = {
  '1w': 'w1',
  '1m': 'm1',
  '3m': 'm3',
  '1y': 'y1',
  all: 'all',
}

export const periodFromParam = (param: PeriodParam): Period => PARAM_TO_PERIOD[param]

/** Days that a finite period must overlap (inclusive of the unfinished current week). */
export const PERIOD_DAYS: Record<Exclude<Period, 'all'>, number> = {
  w1: 7,
  m1: 30,
  m3: 91,
  y1: 365,
}

export type WeekCounts = {
  /** Commits on the default branch. */
  c: number
  /** Merged pull requests authored. */
  p: number
  /** Reviews on other people's merged PRs. */
  r: number
  /** ISO date of the Sunday that starts the GitHub week (UTC). */
  w: string
}

export type PeriodTotals = {
  commits: number
  pullRequests: number
  reviews: number
  score: number
}

export type PeriodTotalsWithProjects = PeriodTotals & { projects: number }

export const emptyTotals = (): PeriodTotals => ({
  commits: 0,
  pullRequests: 0,
  reviews: 0,
  score: 0,
})

export const scoreOf = (commits: number, pullRequests: number, reviews: number): number =>
  commits * WEIGHTS.commits + pullRequests * WEIGHTS.pullRequests + reviews * WEIGHTS.reviews

/** Start of the GitHub week containing `date` (Sunday 00:00 UTC). */
export function weekStart(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  d.setUTCDate(d.getUTCDate() - d.getUTCDay())
  return d
}

export const weekStartIso = (date: Date): string => weekStart(date).toISOString().slice(0, 10)

/**
 * Earliest week start included in a period. Weeks that *overlap* the last N days are included,
 * so the unfinished current week always counts. Returns null for `all`.
 */
export function windowStart(period: Period, now: Date): Date | null {
  if (period === 'all') return null
  const days = PERIOD_DAYS[period]
  const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000)
  return weekStart(cutoff)
}

export function weekInPeriod(weekIso: string, period: Period, now: Date): boolean {
  const start = windowStart(period, now)
  if (!start) return true
  return weekIso >= start.toISOString().slice(0, 10)
}

export function totalsFromWeeks(weeks: WeekCounts[], period: Period, now: Date): PeriodTotals {
  let commits = 0
  let pullRequests = 0
  let reviews = 0
  for (const week of weeks) {
    if (!weekInPeriod(week.w, period, now)) continue
    commits += week.c
    pullRequests += week.p
    reviews += week.r
  }
  return { commits, pullRequests, reviews, score: scoreOf(commits, pullRequests, reviews) }
}

export function allPeriodTotals(
  weeks: WeekCounts[],
  now: Date,
): Record<Period, PeriodTotals> {
  const result = {} as Record<Period, PeriodTotals>
  for (const period of PERIODS) result[period] = totalsFromWeeks(weeks, period, now)
  return result
}

/** Merge sparse week arrays; later values for the same `w` overwrite earlier ones for the given keys. */
export function mergeWeeks(
  existing: WeekCounts[],
  updates: WeekCounts[],
  keys: Array<'c' | 'p' | 'r'> = ['c', 'p', 'r'],
): WeekCounts[] {
  const byWeek = new Map<string, WeekCounts>()
  for (const week of existing) byWeek.set(week.w, { ...week })
  for (const update of updates) {
    const current = byWeek.get(update.w) ?? { c: 0, p: 0, r: 0, w: update.w }
    for (const key of keys) current[key] = update[key]
    byWeek.set(update.w, current)
  }
  return [...byWeek.values()]
    .filter((week) => week.c > 0 || week.p > 0 || week.r > 0)
    .sort((a, b) => a.w.localeCompare(b.w))
}

/**
 * Replace PR/review counts for weeks from `cutoffIso` onwards with `updates`, and keep older weeks.
 * Commit counts are left as they are unless `updates` also carries them and `keys` includes `c`.
 */
export function replaceWeeksFrom(
  existing: WeekCounts[],
  updates: WeekCounts[],
  cutoffIso: string,
  keys: Array<'c' | 'p' | 'r'> = ['p', 'r'],
): WeekCounts[] {
  const kept = existing.filter((week) => week.w < cutoffIso)
  const cleared = existing
    .filter((week) => week.w >= cutoffIso)
    .map((week) => {
      const next = { ...week }
      for (const key of keys) next[key] = 0
      return next
    })
  return mergeWeeks(kept.concat(cleared), updates, keys)
}

export const avatarUrlFor = (githubId: string | number): string =>
  `https://avatars.githubusercontent.com/u/${githubId}`

export const isBotLogin = (login: string | null | undefined): boolean =>
  Boolean(login && (login.endsWith('[bot]') || login === 'ghost'))

export const CORE_REPOSITORY = 'payloadcms/payload'
export const FULL_SYNC_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000
export const FINGERPRINT_BATCH_SIZE = 50
