import {
  allPeriodTotals,
  avatarUrlFor,
  isBotLogin,
  mergeWeeks,
  replaceWeeksFrom,
  weekStartIso,
  type WeekCounts,
} from '@/contributors/score'

import {
  isBotAuthor,
  type MergedPullRequest,
  type StatsContributor,
} from './github'

export type PersonKey = string // githubId as string

export type PersonBuckets = Map<PersonKey, { avatarUrl: string; login: string; weeks: WeekCounts[] }>

const emptyWeek = (w: string): WeekCounts => ({ c: 0, p: 0, r: 0, w })

/** Apply REST commit stats: replace all commit counts, keep existing PR/review counts. */
export function applyCommitStats(
  buckets: PersonBuckets,
  stats: StatsContributor[],
): void {
  for (const entry of stats) {
    if (!entry.author || entry.author.type === 'Bot' || isBotLogin(entry.author.login)) continue
    const id = String(entry.author.id)
    const existing = buckets.get(id)
    const commitWeeks: WeekCounts[] = entry.weeks
      .filter((week) => week.c > 0)
      .map((week) => ({
        c: week.c,
        p: 0,
        r: 0,
        w: new Date(week.w * 1000).toISOString().slice(0, 10),
      }))
    if (!commitWeeks.length && !existing) continue
    const previous = existing?.weeks ?? []
    // Keep PR/review from previous; replace commits entirely from stats.
    const withoutCommits = previous.map((week) => ({ ...week, c: 0 }))
    const merged = mergeWeeks(withoutCommits, commitWeeks, ['c'])
    buckets.set(id, {
      avatarUrl: existing?.avatarUrl || entry.author.avatar_url || avatarUrlFor(id),
      login: entry.author.login,
      weeks: merged,
    })
  }
}

/** Build PR/review week counts from merged PRs (each reviewer once per PR; author reviews skipped). */
export function weeksFromPullRequests(pullRequests: MergedPullRequest[]): PersonBuckets {
  const buckets: PersonBuckets = new Map()

  const touch = (
    author: MergedPullRequest['author'],
    week: string,
    field: 'p' | 'r',
  ) => {
    if (isBotAuthor(author) || !author?.databaseId || !author.login) return
    const id = String(author.databaseId)
    const current = buckets.get(id) ?? {
      avatarUrl: author.avatarUrl || avatarUrlFor(id),
      login: author.login,
      weeks: [],
    }
    current.login = author.login
    if (author.avatarUrl) current.avatarUrl = author.avatarUrl
    const byWeek = new Map(current.weeks.map((w) => [w.w, { ...w }]))
    const row = byWeek.get(week) ?? emptyWeek(week)
    row[field] += 1
    byWeek.set(week, row)
    current.weeks = [...byWeek.values()].sort((a, b) => a.w.localeCompare(b.w))
    buckets.set(id, current)
  }

  for (const pr of pullRequests) {
    if (!pr.mergedAt) continue
    const week = weekStartIso(new Date(pr.mergedAt))
    touch(pr.author, week, 'p')
    const authorId = pr.author?.databaseId
    const seen = new Set<number>()
    for (const review of pr.reviews?.nodes ?? []) {
      if (!review?.author?.databaseId) continue
      if (review.author.databaseId === authorId) continue
      if (seen.has(review.author.databaseId)) continue
      seen.add(review.author.databaseId)
      touch(review.author, week, 'r')
    }
  }

  return buckets
}

/** Merge PR/review buckets into existing person buckets, optionally only from a cutoff week. */
export function applyPullRequestWeeks(
  buckets: PersonBuckets,
  prBuckets: PersonBuckets,
  cutoffIso: string | null,
): void {
  for (const [id, person] of prBuckets) {
    const existing = buckets.get(id)
    const previous = existing?.weeks ?? []
    const updates = person.weeks
    const merged = cutoffIso
      ? replaceWeeksFrom(previous, updates, cutoffIso, ['p', 'r'])
      : mergeWeeks(
          previous.map((w) => ({ ...w, p: 0, r: 0 })),
          updates,
          ['p', 'r'],
        )
    buckets.set(id, {
      avatarUrl: person.avatarUrl || existing?.avatarUrl || avatarUrlFor(id),
      login: person.login || existing?.login || id,
      weeks: merged,
    })
  }

  // Full replace: clear PR/review for people who no longer appear in the PR set.
  if (!cutoffIso) {
    for (const [id, person] of buckets) {
      if (prBuckets.has(id)) continue
      const cleared = person.weeks.map((w) => ({ ...w, p: 0, r: 0 })).filter((w) => w.c > 0)
      if (!cleared.length) buckets.delete(id)
      else buckets.set(id, { ...person, weeks: cleared })
    }
  }
}

export { allPeriodTotals }
