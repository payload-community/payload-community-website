import { Trans } from '@lingui/react/macro'
import Link from 'next/link'
import React from 'react'

import { PROJECT_TYPES } from '@/collections/Projects'
import { initLingui } from '@/lingui/server'
import { PROJECT_TYPE_PLURAL_LABELS } from '@/website/labels'

import { PROJECT_TYPE_LISTINGS } from './params'

const TYPE_CARD_COPY = {
  build: (
    <Trans comment="Short description on the Projects page card that links to the builds listing">
      Community distributions of Payload with extra features, patches or merged changes.
    </Trans>
  ),
  example: (
    <Trans comment="Short description on the Projects page card that links to the examples listing">
      Starter apps and sample projects that show how to build with Payload.
    </Trans>
  ),
  plugin: (
    <Trans comment="Short description on the Projects page card that links to the plugins listing">
      Extensions that add features to a Payload app.
    </Trans>
  ),
} as const

/** Small links from the all-projects listing to the type-specific pages. */
export const ProjectTypeCards: React.FC = () => {
  const i18n = initLingui()
  return (
    <ul className="mb-8 grid gap-3 sm:grid-cols-3" data-testid="project-type-cards">
      {PROJECT_TYPES.map((type) => {
        const listing = PROJECT_TYPE_LISTINGS[type]
        return (
          <li key={type}>
            <Link
              className="flex h-full flex-col gap-1 rounded-lg border border-border bg-card p-4 shadow-sm transition-colors hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              href={listing.path}
            >
              <span className="font-medium">{i18n._(PROJECT_TYPE_PLURAL_LABELS[type])}</span>
              <span className="text-sm text-muted-foreground">{TYPE_CARD_COPY[type]}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
