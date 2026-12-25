import {
  APIError,
  slugField,
  type Access,
  type CollectionAfterChangeHook,
  type CollectionAfterDeleteHook,
  type CollectionBeforeChangeHook,
  type CollectionBeforeValidateHook,
  type CollectionConfig,
} from 'payload'
import { slugify } from 'payload/shared'

import { adminFieldOnly, isAdmin, isModerator, isSignedIn, isSystem, noOne } from '@/access'
import { organizationRatingGroup } from '@/contributors/fields'
import { assertOrganizationSlot } from '@/contributors/limit'
import { relinkUser } from '@/contributors/links'
import { emptyToNull } from '@/fields/hooks/emptyToNull'
import { validateURL } from '@/fields/validateURL'
import { SYNC_CONTEXT } from '@/sync/write'
import { revalidateOrganization } from '@/website/revalidate'

const systemOnly = { create: noOne, update: noOne }

const readPublicOrModerator: Access = ({ req: { user } }) => {
  if (isModerator(user)) return true
  return { hidden: { not_equals: true } }
}

const canUpdateOrg: Access = ({ req: { user } }) => {
  if (!user) return false
  if (isModerator(user)) return true
  return { owner: { equals: user.id } }
}

const setOwnerOnCreate: CollectionBeforeChangeHook = async ({ data, operation, originalDoc, req }) => {
  if (!data) return data
  if (operation === 'create') {
    if (isSystem(req)) {
      if (!data.slug && data.name) data.slug = slugify(String(data.name))
      return data
    }
    if (!req.user) throw new APIError('Unauthorized', 401)
    if (!req.user._verified && !isAdmin(req.user)) {
      throw new APIError('Verify your email before creating an organization.', 403)
    }
    await assertOrganizationSlot(req, req.user.id)
    if (!isAdmin(req.user) || !data.owner) data.owner = req.user.id
    if (!data.slug && data.name) data.slug = slugify(String(data.name))
  }
  // Non-admins cannot change the owner.
  if (operation === 'update' && !isAdmin(req.user) && data.owner !== undefined) {
    data.owner = originalDoc?.owner
  }
  if (operation === 'create' && !data.origin) data.origin = 'manual'
  // Imported GitHub login stays system-set; moderators may still edit name and description.
  if (
    operation === 'update' &&
    originalDoc?.origin === 'imported' &&
    !isSystem(req) &&
    data.githubLogin !== undefined
  ) {
    data.githubLogin = originalDoc.githubLogin
  }
  return data
}

const validateGithubLogin: CollectionBeforeValidateHook = ({ data }) => {
  if (!data?.githubLogin) return data
  const login = String(data.githubLogin).trim().replace(/^@/, '')
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/.test(login)) {
    throw new APIError('Enter a valid GitHub organization or user login.', 400)
  }
  data.githubLogin = login.toLowerCase()
  return data
}

const afterCreateAddOwner: CollectionAfterChangeHook = async ({ doc, operation, req }) => {
  if (operation !== 'create') {
    revalidateOrganization(doc.id, doc.slug)
    return
  }
  const ownerId = typeof doc.owner === 'object' ? doc.owner?.id : doc.owner
  if (ownerId) {
    // Membership create triggers relink + rating; avoid double work if it already exists.
    const existing = await req.payload.find({
      collection: 'organization-members',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      req,
      where: {
        and: [{ organization: { equals: doc.id } }, { user: { equals: ownerId } }],
      },
    })
    if (!existing.docs.length) {
      await req.payload.create({
        collection: 'organization-members',
        context: SYNC_CONTEXT,
        data: { organization: doc.id, user: ownerId },
        overrideAccess: true,
        req,
      })
    }
  }
  revalidateOrganization(doc.id, doc.slug)
}

const afterDeleteCleanup: CollectionAfterDeleteHook = async ({ doc, req }) => {
  const { docs: memberships } = await req.payload.find({
    collection: 'organization-members',
    depth: 0,
    overrideAccess: true,
    pagination: false,
    req,
    where: { organization: { equals: doc.id } },
  })
  const userIds: Array<number | string> = []
  for (const membership of memberships) {
    const userId = typeof membership.user === 'object' ? membership.user?.id : membership.user
    if (userId) userIds.push(userId)
    await req.payload.delete({
      collection: 'organization-members',
      context: SYNC_CONTEXT,
      id: membership.id,
      overrideAccess: true,
      req,
    })
  }
  for (const userId of userIds) await relinkUser(req.payload, userId, req)
  revalidateOrganization(doc.id, doc.slug)
}

export const Organizations: CollectionConfig<'organizations'> = {
  slug: 'organizations',
  access: {
    create: ({ req: { user } }) => Boolean(user && (isAdmin(user) || (isSignedIn(user) && user._verified))),
    delete: canUpdateOrg,
    read: readPublicOrModerator,
    update: canUpdateOrg,
  },
  admin: {
    defaultColumns: ['name', 'slug', 'origin', 'memberCount', 'contributorCount', 'updatedAt'],
    group: 'Community',
    useAsTitle: 'name',
  },
  defaultSort: '-rating.y1',
  fields: [
    { name: 'name', type: 'text', required: true, unique: true },
    slugField({ useAsSlug: 'name' }),
    {
      name: 'description',
      type: 'textarea',
      maxLength: 500,
    },
    { name: 'website', type: 'text', validate: validateURL },
    {
      name: 'githubLogin',
      type: 'text',
      admin: { description: 'Optional GitHub org/user login used for the avatar.' },
      hooks: { beforeValidate: [emptyToNull] },
      index: true,
    },
    {
      name: 'githubOwnerType',
      type: 'select',
      access: systemOnly,
      admin: { position: 'sidebar', readOnly: true },
      options: [
        { label: 'Organization', value: 'Organization' },
        { label: 'User', value: 'User' },
      ],
    },
    {
      name: 'origin',
      type: 'select',
      access: { create: noOne, update: noOne },
      admin: { position: 'sidebar', readOnly: true },
      defaultValue: 'manual',
      options: [
        { label: 'Imported', value: 'imported' },
        { label: 'Manual', value: 'manual' },
      ],
    },
    {
      name: 'hidden',
      type: 'checkbox',
      access: systemOnly,
      admin: {
        description: 'Imported organization whose GitHub owner no longer has a published project.',
        position: 'sidebar',
        readOnly: true,
      },
      defaultValue: false,
      index: true,
    },
    {
      name: 'owner',
      type: 'relationship',
      access: { create: noOne, update: adminFieldOnly },
      admin: {
        description: 'Empty when the owner deleted their account.',
        position: 'sidebar',
        readOnly: true,
      },
      relationTo: 'users',
    },
    {
      name: 'members',
      type: 'join',
      collection: 'organization-members',
      on: 'organization',
      admin: { defaultColumns: ['user', 'createdAt'] },
    },
    {
      name: 'memberCount',
      type: 'number',
      access: { create: noOne, update: noOne },
      admin: { position: 'sidebar', readOnly: true },
      defaultValue: 0,
    },
    {
      name: 'contributorCount',
      type: 'number',
      access: { create: noOne, update: noOne },
      admin: { position: 'sidebar', readOnly: true },
      defaultValue: 0,
    },
    organizationRatingGroup('rating'),
    organizationRatingGroup('coreRating'),
  ],
  hooks: {
    afterChange: [afterCreateAddOwner],
    afterDelete: [afterDeleteCleanup],
    beforeChange: [setOwnerOnCreate],
    beforeValidate: [validateGithubLogin],
  },
}
