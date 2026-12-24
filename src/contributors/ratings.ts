import type { Payload, PayloadRequest } from 'payload'

import { PERIODS, type Period } from '@/contributors/score'
import type { Contribution, ContributionRepository, Contributor, Organization } from '@/payload-types'
import { SYNC_CONTEXT, changedFields } from '@/sync/write'

const emptyRatings = (): Record<Period, number> =>
  Object.fromEntries(PERIODS.map((period) => [period, 0])) as Record<Period, number>

export const isGitHubOrganization = (
  org: Pick<Organization, 'githubOwnerType'>,
): boolean => org.githubOwnerType === 'Organization'

/** Sum ecosystem contribution scores on an organization's plugin repositories. */
export function sumRepoContributionRatings(
  rows: Array<Pick<Contribution, 'contributor' | 'totals'>>,
  hiddenContributorIds: Set<string>,
): { contributorCount: number; rating: Record<Period, number> } {
  const rating = emptyRatings()
  const contributors = new Set<string>()
  for (const row of rows) {
    const contributorId = String(
      typeof row.contributor === 'object' ? row.contributor?.id : row.contributor,
    )
    if (!contributorId || hiddenContributorIds.has(contributorId)) continue
    let scored = false
    for (const period of PERIODS) {
      const score = row.totals?.[period]?.score ?? 0
      rating[period] += score
      if (period === 'all' && score > 0) scored = true
    }
    if (scored) contributors.add(contributorId)
  }
  return { contributorCount: contributors.size, rating }
}

/** Sum members' stored contributor scores (community organizations). */
export function sumMemberScoreRatings(
  contributors: Array<Pick<Contributor, 'stats'>>,
): { coreRating: Record<Period, number>; rating: Record<Period, number> } {
  const rating = emptyRatings()
  const coreRating = emptyRatings()
  for (const contributor of contributors) {
    for (const period of PERIODS) {
      rating[period] += contributor.stats?.ecosystem?.[period]?.score ?? 0
      coreRating[period] += contributor.stats?.core?.[period]?.score ?? 0
    }
  }
  return { coreRating, rating }
}

const relationshipId = (value: unknown): string | null => {
  if (value === null || value === undefined) return null
  if (typeof value === 'object' && value && 'id' in value) return String((value as { id: unknown }).id)
  return String(value)
}

/**
 * Recompute organization ratings.
 * GitHub Organization owners: sum of contribution scores on that org's plugin repos.
 * Other organizations: sum of members' ecosystem scores.
 * `coreRating` always sums members' core scores.
 * When `orgIds` is omitted, every organization is recomputed.
 */
export async function recomputeOrganizationRatings(
  payload: Payload,
  orgIds?: Array<number | string>,
  req?: PayloadRequest,
): Promise<void> {
  const where = orgIds?.length ? { id: { in: orgIds.map(String) } } : undefined
  const { docs: organizations } = await payload.find({
    collection: 'organizations',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    req,
    ...(where ? { where } : {}),
  })

  const { docs: hiddenContributors } = await payload.find({
    collection: 'contributors',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    req,
    where: { hidden: { equals: true } },
  })
  const hiddenIds = new Set((hiddenContributors as Contributor[]).map((c) => String(c.id)))

  for (const org of organizations as Organization[]) {
    const { docs: memberships } = await payload.find({
      collection: 'organization-members',
      depth: 0,
      overrideAccess: true,
      pagination: false,
      req,
      where: { organization: { equals: org.id } },
    })
    const userIds = memberships
      .map((m) => (typeof m.user === 'object' ? m.user?.id : m.user))
      .filter(Boolean)
      .map(String)

    let memberContributors: Contributor[] = []
    if (userIds.length) {
      const { docs } = await payload.find({
        collection: 'contributors',
        depth: 0,
        overrideAccess: true,
        pagination: false,
        req,
        where: {
          and: [{ user: { in: userIds } }, { hidden: { not_equals: true } }],
        },
      })
      memberContributors = docs as Contributor[]
    }
    const memberTotals = sumMemberScoreRatings(memberContributors)

    let rating = memberTotals.rating
    let contributorCount = 0

    if (isGitHubOrganization(org)) {
      const { docs: repos } = await payload.find({
        collection: 'contribution-repositories',
        depth: 0,
        overrideAccess: true,
        pagination: false,
        req,
        where: {
          and: [
            { organization: { equals: org.id } },
            { excluded: { not_equals: true } },
            { scope: { equals: 'ecosystem' } },
          ],
        },
      })
      const repoIds = (repos as ContributionRepository[]).map((repo) => String(repo.id))
      let rows: Contribution[] = []
      if (repoIds.length) {
        const { docs } = await payload.find({
          collection: 'contributions',
          depth: 0,
          overrideAccess: true,
          pagination: false,
          req,
          where: { repository: { in: repoIds } },
        })
        rows = docs as Contribution[]
      }
      const repoTotals = sumRepoContributionRatings(rows, hiddenIds)
      rating = repoTotals.rating
      contributorCount = repoTotals.contributorCount
    }

    const data = {
      contributorCount,
      coreRating: memberTotals.coreRating,
      memberCount: memberships.length,
      rating,
    }
    const changes = changedFields(org, data)
    if (!Object.keys(changes).length) continue
    await payload.update({
      collection: 'organizations',
      context: SYNC_CONTEXT,
      data: changes,
      depth: 0,
      id: org.id,
      overrideAccess: true,
      req,
    })
  }
}
