import Link from 'next/link'
import React from 'react'

import { initLingui } from '@/lingui/server'
import { CONTRIBUTORS_COPY } from '@/website/contributors/labels'

export function ContributorTabs({ active }: { active: 'core' | 'ecosystem' }) {
  const i18n = initLingui()
  const tabs = [
    { href: '/contributors', id: 'ecosystem' as const, label: i18n._(CONTRIBUTORS_COPY.ecosystemTab) },
    { href: '/contributors/core', id: 'core' as const, label: i18n._(CONTRIBUTORS_COPY.coreTab) },
  ]
  return (
    <nav aria-label={i18n._(CONTRIBUTORS_COPY.title)} className="mb-8 flex gap-4 border-b border-border">
      {tabs.map((tab) => (
        <Link
          aria-current={active === tab.id ? 'page' : undefined}
          className={
            active === tab.id
              ? 'border-b-2 border-foreground pb-2 font-medium'
              : 'pb-2 text-muted-foreground hover:text-foreground'
          }
          href={tab.href}
          key={tab.id}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}
