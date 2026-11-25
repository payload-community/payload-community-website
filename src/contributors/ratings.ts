import type { Payload, PayloadRequest } from 'payload'

import { PERIODS, type Period } from '@/contributors/score'
import type { Contributor, Organization } from '@/payload-types'
import { SYNC_CONTEXT, changedFields } from '@/sync/write'

const emptyRatings = (): Record<Period, number> =>
  Object.fromEntries(PERIODS.map((period) => [period, 0])) as Record<Period, number>

/**
 * Sum linked contributors' ecosystem (and core) scores into organization ratings.
 * When `orgIds` is omitted, every organization is recomputed.
 */
export async function recomputeOrganizationRatings(
  payload: Payload,
  orgIds?: Array<number | string>,
  req?: PayloadRequest,
): Promise<void> {
  const where = orgIds?.length
    ? { id: { in: orgIds.map(String) } }
    : undefined
  const { docs: organizations } = await payload.find({
    collection: 'organizations',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    req,
    ...(where ? { where } : {}),
  })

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

    const rating = emptyRatings()
    const coreRating = emptyRatings()

    if (userIds.length) {
      const { docs: contributors } = await payload.find({
        collection: 'contributors',
        depth: 0,
        overrideAccess: true,
        pagination: false,
        req,
        where: {
          and: [
            { user: { in: userIds } },
            { hidden: { not_equals: true } },
          ],
        },
      })
      for (const contributor of contributors as Contributor[]) {
        for (const period of PERIODS) {
          rating[period] += contributor.stats?.ecosystem?.[period]?.score ?? 0
          coreRating[period] += contributor.stats?.core?.[period]?.score ?? 0
        }
      }
    }

    const data = {
      coreRating,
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
