import type { Payload, PayloadRequest } from 'payload'

import { SYNC_CONTEXT } from '@/sync/write'
import type { Contributor } from '@/payload-types'

/**
 * Link a portal user to their contributor row (by githubId) and refresh
 * `isMember`, `user` and `organizations` on that row.
 */
export async function relinkUser(
  payload: Payload,
  userId: number | string,
  req?: PayloadRequest,
): Promise<void> {
  const user = await payload.findByID({
    collection: 'users',
    depth: 0,
    disableErrors: true,
    id: userId,
    overrideAccess: true,
    req,
    select: { githubId: true },
  })
  if (!user) return

  // Clear previous link for this user on any contributor.
  const { docs: previouslyLinked } = await payload.find({
    collection: 'contributors',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    req,
    where: { user: { equals: userId } },
  })
  for (const doc of previouslyLinked as Contributor[]) {
    if (user.githubId && doc.githubId === user.githubId) continue
    await payload.update({
      collection: 'contributors',
      context: SYNC_CONTEXT,
      data: { isMember: false, organizations: [], user: null },
      depth: 0,
      id: doc.id,
      overrideAccess: true,
      req,
    })
  }

  if (!user.githubId) return

  const { docs } = await payload.find({
    collection: 'contributors',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
    where: { githubId: { equals: user.githubId } },
  })
  const contributor = docs[0] as Contributor | undefined
  if (!contributor) return

  const { docs: memberships } = await payload.find({
    collection: 'organization-members',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    req,
    where: { user: { equals: userId } },
  })
  const organizationIds = memberships.map((m) =>
    typeof m.organization === 'object' ? m.organization?.id : m.organization,
  ).filter(Boolean)

  await payload.update({
    collection: 'contributors',
    context: SYNC_CONTEXT,
    data: {
      isMember: true,
      organizations: organizationIds as string[],
      user: String(userId),
    },
    depth: 0,
    id: contributor.id,
    overrideAccess: true,
    req,
  })
}

/** Refresh organization links for every member of an organization. */
export async function relinkOrganizationMembers(
  payload: Payload,
  organizationId: number | string,
  req?: PayloadRequest,
): Promise<void> {
  const { docs: memberships } = await payload.find({
    collection: 'organization-members',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    req,
    where: { organization: { equals: organizationId } },
  })
  for (const membership of memberships) {
    const userId = typeof membership.user === 'object' ? membership.user?.id : membership.user
    if (userId) await relinkUser(payload, userId, req)
  }
}
