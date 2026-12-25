import type { Block } from 'payload'

import { PROJECT_TYPES } from '@/collections/Projects'

export const COLLECTION_LIST_SORTS = {
  posts: ['latest'],
  projects: ['stars', 'latest'],
} as const

/** Lists entries of a portal collection (latest news, top projects, featured builds). */
export const CollectionList: Block = {
  slug: 'collectionList',
  interfaceName: 'CollectionListBlock',
  labels: { plural: 'Collection lists', singular: 'Collection list' },
  fields: [
    { name: 'heading', type: 'text' },
    {
      name: 'relationTo',
      type: 'select',
      options: [
        { label: 'News (posts)', value: 'posts' },
        { label: 'Projects', value: 'projects' },
      ],
      required: true,
    },
    {
      name: 'projectType',
      type: 'select',
      admin: {
        condition: (_, siblingData) => siblingData?.relationTo === 'projects',
        description: 'Limit the list to one project type. Leave empty for every type.',
      },
      options: [
        { label: 'Plugin', value: 'plugin' },
        { label: 'Build', value: 'build' },
        { label: 'Example', value: 'example' },
      ],
    },
    {
      name: 'sort',
      type: 'select',
      defaultValue: 'latest',
      options: [
        { label: 'Latest first', value: 'latest' },
        { label: 'Most stars (projects)', value: 'stars' },
      ],
      required: true,
      validate: (value: unknown, { siblingData }: { siblingData: { relationTo?: string } }) => {
        const allowed = COLLECTION_LIST_SORTS[siblingData.relationTo as keyof typeof COLLECTION_LIST_SORTS]
        return !allowed || (allowed as readonly unknown[]).includes(value) || 'Not available for this collection.'
      },
    },
    { name: 'limit', type: 'number', defaultValue: 6, max: 24, min: 1, required: true },
    {
      name: 'link',
      type: 'group',
      fields: [
        { name: 'label', type: 'text' },
        { name: 'href', type: 'text', admin: { description: 'e.g. /news' } },
      ],
    },
  ],
}

export const isProjectType = (value: unknown): value is (typeof PROJECT_TYPES)[number] =>
  typeof value === 'string' && (PROJECT_TYPES as readonly string[]).includes(value)
