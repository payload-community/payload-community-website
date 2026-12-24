import type { Access, CollectionConfig } from 'payload'

import { adminOnly, isAdmin, noOne } from '@/access'
import { contributionTotalsGroup } from '@/contributors/fields'

const systemOnly = { create: noOne, update: noOne }

/** Public reads exclude contributions whose contributor is hidden. */
const readPublicOrAdmin: Access = ({ req: { user } }) => {
  if (isAdmin(user)) return true
  return { 'contributor.hidden': { not_equals: true } }
}

export const Contributions: CollectionConfig<'contributions'> = {
  slug: 'contributions',
  access: {
    create: adminOnly,
    delete: adminOnly,
    read: readPublicOrAdmin,
    update: adminOnly,
  },
  admin: {
    defaultColumns: ['contributor', 'repository', 'scope', 'updatedAt'],
    group: 'Synchronization',
    hidden: ({ user }) => !isAdmin(user),
    useAsTitle: 'id',
  },
  indexes: [{ fields: ['contributor', 'repository'], unique: true }],
  fields: [
    {
      name: 'contributor',
      type: 'relationship',
      access: systemOnly,
      admin: { readOnly: true },
      index: true,
      relationTo: 'contributors',
      required: true,
    },
    {
      name: 'repository',
      type: 'relationship',
      access: systemOnly,
      admin: { readOnly: true },
      index: true,
      relationTo: 'contribution-repositories',
      required: true,
    },
    {
      name: 'scope',
      type: 'select',
      access: systemOnly,
      admin: { readOnly: true },
      index: true,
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
      index: true,
      relationTo: 'projects',
    },
    {
      name: 'weeks',
      type: 'json',
      access: {
        create: noOne,
        read: ({ req: { user } }) => isAdmin(user),
        update: noOne,
      },
      admin: { description: 'Sparse weekly buckets [{w,c,p,r}].', readOnly: true },
    },
    contributionTotalsGroup(),
  ],
}
