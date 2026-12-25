import type { CollectionConfig } from 'payload'

import { adminOnly, isAdmin, noOne } from '@/access'

const systemOnly = { create: noOne, update: noOne }

export const SyncRuns: CollectionConfig<'sync-runs'> = {
  slug: 'sync-runs',
  access: {
    create: adminOnly,
    delete: adminOnly,
    read: adminOnly,
    update: adminOnly,
  },
  admin: {
    defaultColumns: ['task', 'trigger', 'status', 'startedAt', 'finishedAt', 'durationMs'],
    group: 'Synchronization',
    hidden: ({ user }) => !isAdmin(user),
    useAsTitle: 'task',
  },
  defaultSort: '-startedAt',
  fields: [
    {
      name: 'task',
      type: 'select',
      access: systemOnly,
      admin: { readOnly: true },
      options: [
        { label: 'Posts', value: 'syncPosts' },
        { label: 'Projects', value: 'syncProjects' },
        { label: 'Contributors', value: 'syncContributors' },
      ],
      required: true,
    },
    {
      name: 'trigger',
      type: 'select',
      access: systemOnly,
      admin: { readOnly: true },
      options: [
        { label: 'Manual', value: 'manual' },
        { label: 'Schedule', value: 'schedule' },
      ],
      required: true,
    },
    {
      name: 'status',
      type: 'select',
      access: systemOnly,
      admin: { readOnly: true },
      options: [
        { label: 'Running', value: 'running' },
        { label: 'Success', value: 'success' },
        { label: 'Partial', value: 'partial' },
        { label: 'Failed', value: 'failed' },
      ],
      required: true,
    },
    {
      name: 'jobId',
      type: 'text',
      access: systemOnly,
      admin: { readOnly: true },
      index: true,
    },
    { name: 'input', type: 'json', access: systemOnly, admin: { readOnly: true } },
    {
      name: 'startedAt',
      type: 'date',
      access: systemOnly,
      admin: { readOnly: true },
      required: true,
    },
    { name: 'finishedAt', type: 'date', access: systemOnly, admin: { readOnly: true } },
    { name: 'durationMs', type: 'number', access: systemOnly, admin: { readOnly: true } },
    { name: 'stats', type: 'json', access: systemOnly, admin: { readOnly: true } },
    { name: 'error', type: 'textarea', access: systemOnly, admin: { readOnly: true } },
  ],
}
