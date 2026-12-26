'use client'

import { Trans, useLingui } from '@lingui/react/macro'
import React, { useActionState } from 'react'

import { Button } from '@/components/ui/button'
import { LINK_TYPES } from '@/users/username'

import { updateProfile, type ProfileFormState } from './actions'

const LINK_LABELS: Record<(typeof LINK_TYPES)[number], string> = {
  /* eslint-disable lingui/no-unlocalized-strings -- brand names */
  github: 'GitHub',
  gitlab: 'GitLab',
  linkedin: 'LinkedIn',
  mastodon: 'Mastodon',
  other: 'Other',
  website: 'Website',
  x: 'X',
  /* eslint-enable lingui/no-unlocalized-strings */
}

export const ProfileForm: React.FC<{
  bio: string
  links: { label?: string | null; type: string; url: string }[]
  username: string
}> = ({ bio, links, username }) => {
  const { t } = useLingui()
  const [state, action, pending] = useActionState(updateProfile, { status: 'idle' } as ProfileFormState)
  const rows = [...links, { label: '', type: 'website', url: '' }].slice(0, 10)

  return (
    <form action={action} className="flex flex-col gap-4" data-testid="profile-form">
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">
          <Trans comment="Public profile username field">Username</Trans>
        </span>
        <input
          className="rounded-md border border-border bg-background px-3 py-2"
          defaultValue={username}
          maxLength={39}
          name="username"
          placeholder={t({ comment: 'Username field placeholder', message: 'your-name' })}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">
          <Trans comment="Public profile description field">Description</Trans>
        </span>
        <textarea
          className="min-h-32 rounded-md border border-border bg-background px-3 py-2"
          defaultValue={bio}
          name="bio"
        />
        <span className="text-muted-foreground">
          <Trans>Markdown is supported. You can also edit richer formatting in the admin panel.</Trans>
        </span>
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">
          <Trans comment="Public profile links fieldset">Links</Trans>
        </legend>
        {rows.map((link, index) => (
          <div className="grid gap-2 sm:grid-cols-[8rem_1fr]" key={`${link.url}-${index}`}>
            <select
              className="rounded-md border border-border bg-background px-2 py-2 text-sm"
              defaultValue={link.type || 'website'}
              name={`link-type-${index}`}
            >
              {LINK_TYPES.map((type) => (
                <option key={type} value={type}>
                  {LINK_LABELS[type]}
                </option>
              ))}
            </select>
            <input
              className="rounded-md border border-border bg-background px-3 py-2 text-sm"
              defaultValue={link.url}
              name={`link-url-${index}`}
              placeholder="https://"
              type="url"
            />
          </div>
        ))}
      </fieldset>
      {state.status === 'error' && (
        <p className="text-sm text-destructive" data-testid="profile-form-error">
          {state.message}
        </p>
      )}
      {state.status === 'saved' && (
        <p className="text-sm font-medium text-foreground" data-testid="profile-form-saved">
          <Trans>Profile saved.</Trans>
        </p>
      )}
      <div>
        <Button disabled={pending} type="submit">
          <Trans comment="Save public profile button">Save profile</Trans>
        </Button>
      </div>
    </form>
  )
}
