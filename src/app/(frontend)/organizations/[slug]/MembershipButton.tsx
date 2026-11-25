'use client'

import { Trans, useLingui } from '@lingui/react/macro'
import Link from 'next/link'
import React, { useCallback, useEffect, useState } from 'react'

import { ORGANIZATIONS_COPY } from '@/website/contributors/labels'

type Me = {
  githubId?: string | null
  id: string
} | null

type Props = {
  organizationId: string
  ownerId: string | null
  slug: string
}

export function MembershipButton({ organizationId, ownerId, slug }: Props) {
  const { i18n } = useLingui()
  const [me, setMe] = useState<Me | undefined>(undefined)
  const [membershipId, setMembershipId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [limitReached, setLimitReached] = useState(false)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/users/me', { credentials: 'include', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : { user: null }))
      .then(async (data: { user?: Me }) => {
        const user = data.user ?? null
        setMe(user)
        if (!user) {
          setMembershipId(null)
          return
        }
        const memRes = await fetch(
          `/api/organization-members?where[organization][equals]=${organizationId}&where[user][equals]=${user.id}&limit=1&depth=0`,
          { credentials: 'include', signal: controller.signal },
        )
        const memJson = (await memRes.json().catch(() => null)) as {
          docs?: { id: string }[]
        } | null
        setMembershipId(memJson?.docs?.[0]?.id ?? null)
      })
      .catch(() => {
        if (!controller.signal.aborted) setMe(null)
      })
    return () => controller.abort()
  }, [organizationId, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])

  const join = async () => {
    setBusy(true)
    setLimitReached(false)
    try {
      const res = await fetch('/api/organization-members', {
        body: JSON.stringify({ organization: organizationId }),
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      })
      if (res.status === 429) {
        setLimitReached(true)
        return
      }
      if (!res.ok) return
      reload()
    } finally {
      setBusy(false)
    }
  }

  const leave = async () => {
    if (!membershipId) return
    setBusy(true)
    try {
      const res = await fetch(`/api/organization-members/${membershipId}`, {
        credentials: 'include',
        method: 'DELETE',
      })
      if (!res.ok) return
      reload()
    } finally {
      setBusy(false)
    }
  }

  if (me === undefined) return null

  if (!me) {
    return (
      <Link
        className="btn btn--style-secondary btn--size-small"
        href={`/sign-in?next=${encodeURIComponent(`/organizations/${slug}`)}`}
      >
        {i18n._(ORGANIZATIONS_COPY.signInToJoin)}
      </Link>
    )
  }

  const isOwner = ownerId && String(me.id) === String(ownerId)

  return (
    <div className="flex flex-col items-end gap-2">
      {isOwner && (
        <Link
          className="text-sm hover:underline"
          href={`/admin/collections/organizations/${organizationId}`}
        >
          <Trans comment="Link to edit the organization in the admin">Edit</Trans>
        </Link>
      )}
      {membershipId ? (
        !isOwner && (
          <button
            className="btn btn--style-secondary btn--size-small"
            data-testid="org-leave"
            disabled={busy}
            onClick={() => void leave()}
            type="button"
          >
            {i18n._(ORGANIZATIONS_COPY.leave)}
          </button>
        )
      ) : (
        <button
          className="btn btn--style-primary btn--size-small"
          data-testid="org-join"
          disabled={busy}
          onClick={() => void join()}
          type="button"
        >
          {i18n._(ORGANIZATIONS_COPY.join)}
        </button>
      )}
      {limitReached && (
        <p className="text-sm text-error">{i18n._(ORGANIZATIONS_COPY.limitReached)}</p>
      )}
      {membershipId && !me.githubId && (
        <p className="max-w-xs text-right text-sm text-muted-foreground">
          {i18n._(ORGANIZATIONS_COPY.connectGitHub)}
        </p>
      )}
    </div>
  )
}
