import type { Access, CollectionConfig, FieldAccess, TextField } from 'payload'
import {
  FixedToolbarFeature,
  InlineToolbarFeature,
  lexicalEditor,
  LinkFeature,
} from '@payloadcms/richtext-lexical'

import { adminFieldOnly, isAdmin, isModerator, noOne, ROLES } from '@/access'
import { renderEmail } from '@/email/render'
import { emptyToNull } from '@/fields/hooks/emptyToNull'
import { LINK_TYPES, usernameProblem, normalizeUsername } from '@/users/username'
import { getServerSideURL } from '@/utilities/getURL'

import { resendActivationEndpoint, verifyURL } from './endpoints/resendActivation'
import { anonymizeContent } from './hooks/anonymizeContent'
import {
  grantConfiguredAdminRole,
  markVerifiedAfterReset,
  queueInvitation,
} from './hooks/authHooks'
import { usersBeforeOperation } from './hooks/beforeOperation'
import { assignAndGuardUsername, normalizeUsernameField } from './hooks/profile'
import { relinkContributor } from './hooks/relinkContributor'
import { revalidateProfile, revalidateProfileAfterDelete } from './hooks/revalidateProfile'

const self: Access = ({ req: { user } }) => {
  if (!user) return false
  if (isAdmin(user)) return true
  return { id: { equals: user.id } }
}

/** Verified accounts are public profiles; private fields stay behind field access. */
const readUsers: Access = ({ req: { user } }) => {
  if (isModerator(user) || user) return true
  return { _verified: { equals: true } }
}

const selfOrAdminField: FieldAccess = ({ doc, req: { user } }) =>
  isAdmin(user) || (Boolean(user) && String(doc?.id) === String(user?.id))

const selfOrModeratorField: FieldAccess = ({ doc, req: { user } }) =>
  isModerator(user) || (Boolean(user) && String(doc?.id) === String(user?.id))

const providerField = (name: 'githubId' | 'googleId'): TextField => ({
  name,
  type: 'text',
  access: { create: noOne, read: selfOrAdminField, update: noOne },
  admin: { position: 'sidebar', readOnly: true },
  hooks: { beforeValidate: [emptyToNull] },
  index: true,
})

export const Users: CollectionConfig<'users'> = {
  slug: 'users',
  access: {
    admin: ({ req: { user } }) => Boolean(user),
    create: ({ req: { user } }) => !user || isAdmin(user),
    delete: self,
    read: readUsers,
    unlock: ({ req: { user } }) => isAdmin(user),
    update: self,
  },
  defaultPopulate: {
    avatarUrl: true,
    githubLogin: true,
    name: true,
    username: true,
  },
  admin: {
    defaultColumns: ['name', 'email', 'roles', 'createdAt'],
    group: 'Administration',
    hidden: ({ user }) => !isAdmin(user),
    useAsTitle: 'name',
  },
  auth: {
    forgotPassword: {
      expiration: 60 * 60 * 1000,
      generateEmailHTML: async (args) =>
        (await renderEmail('forgotPassword', { url: `${getServerSideURL()}/admin/reset/${args?.token}` }))
          .html,
      generateEmailSubject: async () =>
        (await renderEmail('forgotPassword', { url: '' })).subject,
    },
    lockTime: 10 * 60 * 1000,
    maxLoginAttempts: 5,
    tokenExpiration: 7 * 24 * 60 * 60,
    useSessions: true,
    verify: {
      generateEmailHTML: async ({ token }) => (await renderEmail('verifyEmail', { url: verifyURL(token) })).html,
      generateEmailSubject: async () => (await renderEmail('verifyEmail', { url: '' })).subject,
    },
  },
  endpoints: [resendActivationEndpoint],
  fields: [
    {
      name: 'hidePasswordOnCreate',
      type: 'ui',
      admin: { components: { Field: '@/collections/Users/HidePasswordOnCreate#HidePasswordOnCreate' } },
    },
    {
      name: 'email',
      type: 'email',
      access: { read: selfOrAdminField, update: adminFieldOnly },
      required: true,
      unique: true,
    },
    { name: 'name', type: 'text' },
    {
      name: 'username',
      type: 'text',
      admin: {
        description:
          'Public profile URL: /u/{username}. Leave empty to use your GitHub login or account id.',
      },
      hooks: { beforeValidate: [emptyToNull] },
      index: true,
      unique: false,
      validate: (value: unknown) => {
        const username = normalizeUsername(value)
        if (!username) return true
        return usernameProblem(username) ?? true
      },
    },
    {
      name: 'bio',
      type: 'richText',
      admin: { description: 'Free-form text shown on your public profile.' },
      editor: lexicalEditor({
        features: ({ rootFeatures }) => [
          ...rootFeatures,
          LinkFeature(),
          FixedToolbarFeature(),
          InlineToolbarFeature(),
        ],
      }),
    },
    {
      name: 'links',
      type: 'array',
      admin: { description: 'GitHub, GitLab, social networks and websites shown on your profile.' },
      fields: [
        {
          name: 'type',
          type: 'select',
          options: LINK_TYPES.map((value) => ({
            label: value === 'x' ? 'X' : value[0].toUpperCase() + value.slice(1),
            value,
          })),
          required: true,
        },
        {
          name: 'url',
          type: 'text',
          required: true,
          validate: (value: unknown) => {
            if (typeof value !== 'string' || !value.trim()) return 'Enter a URL.'
            try {
              const url = new URL(value.trim())
              return url.protocol === 'http:' || url.protocol === 'https:'
                ? true
                : 'Use an http or https URL.'
            } catch {
              return 'Enter a valid URL.'
            }
          },
        },
        { name: 'label', type: 'text' },
      ],
      labels: { plural: 'Links', singular: 'Link' },
      maxRows: 10,
    },
    {
      name: 'roles',
      type: 'select',
      access: { create: adminFieldOnly, read: selfOrAdminField, update: adminFieldOnly },
      admin: { position: 'sidebar' },
      hasMany: true,
      options: ROLES.map((role) => ({ label: role[0].toUpperCase() + role.slice(1), value: role })),
      saveToJWT: true,
    },
    {
      name: 'notifications',
      type: 'group',
      access: { read: selfOrModeratorField },
      fields: [
        {
          name: 'moderation',
          type: 'checkbox',
          admin: {
            condition: (_data, _sibling, { user }) => isModerator(user),
            description: 'Email me when an entry is submitted for review.',
          },
          defaultValue: true,
        },
        {
          name: 'ownEntries',
          type: 'checkbox',
          admin: { description: 'Email me when my entries are approved or rejected.' },
          defaultValue: true,
        },
      ],
    },
    {
      name: 'avatarUrl',
      type: 'text',
      access: { create: noOne, update: noOne },
      admin: { position: 'sidebar', readOnly: true },
    },
    providerField('githubId'),
    {
      name: 'githubLogin',
      type: 'text',
      access: { create: noOne, update: noOne },
      admin: { position: 'sidebar', readOnly: true },
    },
    providerField('googleId'),
    {
      name: 'invitedAt',
      type: 'date',
      access: { read: selfOrAdminField },
      admin: { hidden: true },
    },
  ],
  hooks: {
    afterChange: [queueInvitation, relinkContributor, revalidateProfile],
    afterDelete: [revalidateProfileAfterDelete],
    afterOperation: [markVerifiedAfterReset],
    beforeChange: [assignAndGuardUsername],
    beforeDelete: [anonymizeContent],
    beforeLogin: [grantConfiguredAdminRole],
    beforeOperation: [usersBeforeOperation],
    beforeValidate: [normalizeUsernameField],
  },
  timestamps: true,
}
