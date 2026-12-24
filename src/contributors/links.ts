import type { Payload, PayloadRequest } from 'payload'

import { SYNC_CONTEXT } from '@/sync/write'
import type { Contribution, ContributionRepository, Contributor } from '@/payload-types'

const relationshipId = (value: unknown): string | null => {
  if (value === null || value === undefined) return null
  if (typeof value === 'object' && value && 'id' in value) return String((value as { id: unknown }).id)
  return String(value)
}

/** GitHub organizations of repositories this contributor has ecosystem contributions on. */
export async function contributionOrganizationIds(
  payload: Payload,
  contributorId: number | string,
  req?: PayloadRequest,
): Promise<string[]> {
  const { docs: contributions } = await payload.find({
    collection: 'contributions',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    req,
    where: {
      and: [{ contributor: { equals: contributorId } }, { scope: { equals: 'ecosystem' } }],
    },
  })
  const repoIds = (contributions as Contribution[])
    .map((row) => relationshipId(row.repository))
    .filter((id): id is string => Boolean(id))
  if (!repoIds.length) return []

  const { docs: repos } = await payload.find({
    collection: 'contribution-repositories',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    req,
    where: {
      and: [{ id: { in: repoIds } }, { excluded: { not_equals: true } }],
    },
  })
  const ids = new Set<string>()
  for (const repo of repos as ContributionRepository[]) {
    const orgId = relationshipId(repo.organization)
    if (orgId) ids.add(orgId)
  }
  return [...ids]
}

export async function membershipOrganizationIds(
  payload: Payload,
  userId: number | string,
  req?: PayloadRequest,
): Promise<string[]> {
  const { docs: memberships } = await payload.find({
    collection: 'organization-members',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    req,
    where: { user: { equals: userId } },
  })
  return memberships
    .map((m) => relationshipId(m.organization))
    .filter((id): id is string => Boolean(id))
}

export async function organizationIdsForContributor(
  payload: Payload,
  contributor: Pick<Contributor, 'id' | 'user'>,
  req?: PayloadRequest,
): Promise<string[]> {
  const ids = new Set(await contributionOrganizationIds(payload, contributor.id, req))
  const userId = relationshipId(contributor.user)
  if (userId) {
    for (const id of await membershipOrganizationIds(payload, userId, req)) ids.add(id)
  }
  return [...ids]
}

/** Refresh `organizations` on one contributor from repo work and portal memberships. */
export async function refreshContributorOrganizations(
  payload: Payload,
  contributor: Contributor,
  req?: PayloadRequest,
): Promise<void> {
  const organizations = await organizationIdsForContributor(payload, contributor, req)
  const current = (contributor.organizations ?? [])
    .map((org) => relationshipId(org))
    .filter((id): id is string => Boolean(id))
    .sort()
  const next = [...organizations].sort()
  if (JSON.stringify(current) === JSON.stringify(next)) return
  await payload.update({
    collection: 'contributors',
    context: SYNC_CONTEXT,
    data: { organizations: next },
    depth: 0,
    id: contributor.id,
    overrideAccess: true,
    req,
  })
}

export async function refreshAllContributorOrganizations(
  payload: Payload,
  req?: PayloadRequest,
): Promise<void> {
  const { docs } = await payload.find({
    collection: 'contributors',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    req,
  })
  for (const contributor of docs as Contributor[]) {
    await refreshContributorOrganizations(payload, contributor, req)
  }
}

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
      data: { isMember: false, user: null },
      depth: 0,
      id: doc.id,
      overrideAccess: true,
      req,
    })
    await refreshContributorOrganizations(
      payload,
      { ...doc, isMember: false, user: null },
      req,
    )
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

  const organizations = await organizationIdsForContributor(
    payload,
    { ...contributor, user: String(userId) },
    req,
  )

  await payload.update({
    collection: 'contributors',
    context: SYNC_CONTEXT,
    data: {
      isMember: true,
      organizations,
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
