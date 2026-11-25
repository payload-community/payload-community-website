import type { Access, CollectionConfig } from 'payload'

import { adminFieldOnly, adminOnly, isAdmin, noOne } from '@/access'
import { contributorStatsGroup } from '@/contributors/fields'
import { emptyToNull } from '@/fields/hooks/emptyToNull'

const readPublicOrAdmin: Access = ({ req: { user } }) => {
  if (isAdmin(user)) return true
  return { hidden: { not_equals: true } }
}

export const Contributors: CollectionConfig<'contributors'> = {
  slug: 'contributors',
  access: {
    create: adminOnly,
    delete: adminOnly,
    read: readPublicOrAdmin,
    update: adminOnly,
  },
  admin: {
    components: { beforeListTable: ['@/sync/components/SyncNow#SyncContributorsNow'] },
    defaultColumns: ['login', 'isMember', 'hidden', 'lastContributionAt'],
    group: 'Synchronization',
    hidden: ({ user }) => !isAdmin(user),
    useAsTitle: 'login',
  },
  defaultSort: '-stats.ecosystem.y1.score',
  fields: [
    {
      name: 'githubId',
      type: 'text',
      access: { create: noOne, update: noOne },
      admin: { readOnly: true },
      hooks: { beforeValidate: [emptyToNull] },
      required: true,
      unique: true,
    },
    {
      name: 'login',
      type: 'text',
      access: { create: noOne, update: noOne },
      admin: { readOnly: true },
      index: true,
      required: true,
    },
    {
      name: 'avatarUrl',
      type: 'text',
      access: { create: noOne, update: noOne },
      admin: { readOnly: true },
    },
    {
      name: 'lastContributionAt',
      type: 'date',
      access: { create: noOne, update: noOne },
      admin: { readOnly: true },
    },
    {
      name: 'hidden',
      type: 'checkbox',
      access: { create: adminFieldOnly, update: adminFieldOnly },
      admin: {
        description: 'Hide from public listings (GDPR opt-out). Sync still updates the stored data.',
        position: 'sidebar',
      },
      defaultValue: false,
      index: true,
    },
    {
      name: 'isMember',
      type: 'checkbox',
      access: { create: noOne, update: noOne },
      admin: { position: 'sidebar', readOnly: true },
      defaultValue: false,
      index: true,
    },
    {
      name: 'user',
      type: 'relationship',
      access: { create: noOne, read: adminFieldOnly, update: noOne },
      admin: { position: 'sidebar', readOnly: true },
      relationTo: 'users',
    },
    {
      name: 'organizations',
      type: 'relationship',
      access: { create: noOne, update: noOne },
      admin: { readOnly: true },
      hasMany: true,
      relationTo: 'organizations',
    },
    contributorStatsGroup(),
  ],
}
