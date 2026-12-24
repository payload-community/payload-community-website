import type { CollectionConfig } from 'payload'

import { adminOnly, anyone, isAdmin, noOne } from '@/access'
import { emptyToNull } from '@/fields/hooks/emptyToNull'

const systemOnly = { create: noOne, update: noOne }

export const ContributionRepositories: CollectionConfig<'contribution-repositories'> = {
  slug: 'contribution-repositories',
  access: {
    create: adminOnly,
    delete: adminOnly,
    read: anyone,
    update: adminOnly,
  },
  admin: {
    defaultColumns: ['fullName', 'scope', 'lastSyncedAt', 'lastSyncStatus'],
    group: 'Synchronization',
    hidden: ({ user }) => !isAdmin(user),
    useAsTitle: 'fullName',
  },
  defaultSort: 'fullName',
  fields: [
    {
      name: 'fullName',
      type: 'text',
      access: systemOnly,
      admin: { readOnly: true },
      hooks: {
        beforeValidate: [
          emptyToNull,
          ({ value }) => (typeof value === 'string' ? value.toLowerCase() : value),
        ],
      },
      required: true,
      unique: true,
    },
    {
      name: 'scope',
      type: 'select',
      access: systemOnly,
      admin: { readOnly: true },
      options: [
        { label: 'Ecosystem', value: 'ecosystem' },
        { label: 'Core', value: 'core' },
      ],
      required: true,
    },
    {
      name: 'project',
      type: 'relationship',
      access: systemOnly,
      admin: { readOnly: true },
      relationTo: 'projects',
    },
    {
      name: 'organization',
      type: 'relationship',
      access: systemOnly,
      admin: {
        description: 'Portal organization for a GitHub Organization owner.',
        readOnly: true,
      },
      index: true,
      relationTo: 'organizations',
    },
    {
      name: 'excluded',
      type: 'checkbox',
      access: systemOnly,
      admin: {
        description: 'Left the scan set (hidden, unpublished or fork). Contributions are kept.',
        readOnly: true,
      },
      defaultValue: false,
      index: true,
    },
    {
      name: 'headOid',
      type: 'text',
      access: systemOnly,
      admin: { readOnly: true },
    },
    {
      name: 'mergedPrCount',
      type: 'number',
      access: systemOnly,
      admin: { readOnly: true },
    },
    {
      name: 'lastSyncedAt',
      type: 'date',
      access: systemOnly,
      admin: { readOnly: true },
    },
    {
      name: 'lastFullSyncAt',
      type: 'date',
      access: systemOnly,
      admin: { readOnly: true },
    },
    {
      name: 'lastSyncStatus',
      type: 'select',
      access: systemOnly,
      admin: { readOnly: true },
      options: [
        { label: 'Success', value: 'success' },
        { label: 'Pending', value: 'pending' },
        { label: 'Failed', value: 'failed' },
        { label: 'Missing', value: 'missing' },
      ],
    },
    {
      name: 'lastSyncError',
      type: 'textarea',
      access: systemOnly,
      admin: { readOnly: true },
    },
  ],
}
