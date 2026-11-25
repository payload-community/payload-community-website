import {
  APIError,
  type Access,
  type CollectionAfterChangeHook,
  type CollectionAfterDeleteHook,
  type CollectionBeforeChangeHook,
  type CollectionBeforeDeleteHook,
  type CollectionConfig,
  type Where,
} from 'payload'

import { adminOnly, isAdmin, isModerator, isSignedIn, isSystem, noOne } from '@/access'
import { assertOrganizationSlot } from '@/contributors/limit'
import { relinkUser } from '@/contributors/links'
import { populatedUserField, populateMemberUser } from '@/contributors/populateUser'
import { recomputeOrganizationRatings } from '@/contributors/ratings'
import { revalidateOrganization } from '@/website/revalidate'

const canDeleteMembership: Access = ({ req: { user } }) => {
  if (!user) return false
  if (isModerator(user)) return true
  const where: Where = {
    or: [{ user: { equals: user.id } }, { 'organization.owner': { equals: user.id } }],
  }
  return where
}

const forceSelfAndLimit: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
  if (operation !== 'create' || !data) return data
  if (isSystem(req)) return data
  if (!req.user) throw new APIError('Unauthorized', 401)
  if (!isAdmin(req.user)) {
    data.user = req.user.id
  }
  const userId = data.user ?? req.user.id
  await assertOrganizationSlot(req, userId)
  return data
}

/** Owners cannot remove their own membership (delete the org or reassign ownership instead). */
const preventOwnerLeave: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const membership = await req.payload.findByID({
    collection: 'organization-members',
    depth: 1,
    id,
    overrideAccess: true,
    req,
  })
  if (!membership) return
  const org = typeof membership.organization === 'object' ? membership.organization : null
  const userId = typeof membership.user === 'object' ? membership.user?.id : membership.user
  const ownerId = org && typeof org.owner === 'object' ? org.owner?.id : org?.owner
  if (ownerId && userId && String(ownerId) === String(userId)) {
    throw new APIError(
      'The organization owner cannot leave. Delete the organization or transfer ownership.',
      400,
    )
  }
}

const afterMembershipChange: CollectionAfterChangeHook = async ({ doc, req }) => {
  const userId = typeof doc.user === 'object' ? doc.user?.id : doc.user
  const orgId = typeof doc.organization === 'object' ? doc.organization?.id : doc.organization
  if (userId) await relinkUser(req.payload, userId, req)
  if (orgId) {
    await recomputeOrganizationRatings(req.payload, [orgId], req)
    revalidateOrganization(orgId)
  }
}

const afterMembershipDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  const userId = typeof doc.user === 'object' ? doc.user?.id : doc.user
  const orgId = typeof doc.organization === 'object' ? doc.organization?.id : doc.organization
  if (userId) await relinkUser(req.payload, userId, req)
  if (orgId) {
    await recomputeOrganizationRatings(req.payload, [orgId], req)
    revalidateOrganization(orgId)
  }
}

export const OrganizationMembers: CollectionConfig<'organization-members'> = {
  slug: 'organization-members',
  access: {
    create: ({ req: { user } }) => isSignedIn(user),
    delete: canDeleteMembership,
    read: () => true,
    update: adminOnly,
  },
  admin: {
    defaultColumns: ['organization', 'user', 'createdAt'],
    group: 'Community',
    useAsTitle: 'id',
  },
  indexes: [{ fields: ['organization', 'user'], unique: true }],
  fields: [
    {
      name: 'organization',
      type: 'relationship',
      index: true,
      relationTo: 'organizations',
      required: true,
    },
    {
      name: 'user',
      type: 'relationship',
      access: { update: noOne },
      index: true,
      relationTo: 'users',
      required: true,
    },
    populatedUserField,
  ],
  hooks: {
    afterChange: [afterMembershipChange],
    afterDelete: [afterMembershipDelete],
    afterRead: [populateMemberUser],
    beforeChange: [forceSelfAndLimit],
    beforeDelete: [preventOwnerLeave],
  },
}
