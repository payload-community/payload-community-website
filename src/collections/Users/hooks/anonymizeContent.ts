import type { MongooseAdapter } from '@payloadcms/db-mongodb'
import type { CollectionBeforeDeleteHook, CollectionSlug } from 'payload'

import { relinkUser } from '@/contributors/links'
import { recomputeOrganizationRatings } from '@/contributors/ratings'
import { MODERATED_COLLECTIONS } from '@/moderation/config'
import { SYNC_CONTEXT } from '@/sync/write'

const OWNED_COLLECTIONS = [...MODERATED_COLLECTIONS, 'post-media'] as const satisfies
  readonly CollectionSlug[]

/**
 * Account deletion anonymizes the user's content in every status (ADR-011): `createdBy` is cleared
 * on the documents and on their latest versions (pending drafts). Older versions keep the bare ID.
 * Organization memberships are removed and ownership is cleared (ADR-036).
 */
export const anonymizeContent: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const db = req.payload.db as MongooseAdapter

  for (const collection of OWNED_COLLECTIONS) {
    await db.updateMany({
      collection,
      data: { createdBy: null },
      req,
      returning: false,
      where: { createdBy: { equals: id } },
    })
  }

  for (const collection of MODERATED_COLLECTIONS) {
    await db.versions[collection]?.updateMany(
      { latest: true, 'version.createdBy': id },
      { $set: { 'version.createdBy': null } },
    )
  }

  // Clear ownership; memberships are deleted below.
  const { docs: ownedOrgs } = await req.payload.find({
    collection: 'organizations',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    req,
    where: { owner: { equals: id } },
  })
  for (const org of ownedOrgs) {
    await req.payload.update({
      collection: 'organizations',
      context: SYNC_CONTEXT,
      data: { owner: null },
      depth: 0,
      id: org.id,
      overrideAccess: true,
      req,
    })
  }

  const { docs: memberships } = await req.payload.find({
    collection: 'organization-members',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    req,
    where: { user: { equals: id } },
  })
  const orgIds = new Set<string>()
  for (const membership of memberships) {
    const orgId =
      typeof membership.organization === 'object'
        ? membership.organization?.id
        : membership.organization
    if (orgId) orgIds.add(String(orgId))
    await req.payload.delete({
      collection: 'organization-members',
      context: SYNC_CONTEXT,
      id: membership.id,
      overrideAccess: true,
      req,
    })
  }

  await relinkUser(req.payload, id, req)
  if (orgIds.size) await recomputeOrganizationRatings(req.payload, [...orgIds], req)

  req.payload.logger.info({ userId: id }, 'Anonymized content of deleted user')
}
