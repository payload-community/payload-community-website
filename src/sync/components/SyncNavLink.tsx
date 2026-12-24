import type { ServerProps } from 'payload'
import Link from 'next/link'
import React from 'react'

import { isAdmin } from '@/access'

/** `afterNavLinks`: link to the sync status page (admins). */
export function SyncNavLink({ i18n, payload, user }: ServerProps) {
  if (!user || !isAdmin(user)) return null
  const t = i18n.t as (key: string) => string

  return (
    <Link className="nav__link" href={`${payload.config.routes.admin}/sync`} id="nav-sync">
      <span className="nav__link-label">{t('plc:syncStatus')}</span>
    </Link>
  )
}
