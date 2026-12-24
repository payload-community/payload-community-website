import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { SearchParams } from 'nuqs/server'
import React from 'react'

import { DEFAULT_PERIOD_PARAM, periodFromParam } from '@/contributors/score'
import { initLingui } from '@/lingui/server'
import {
  EmptyState,
  FilterForm,
  ListingHeader,
  Pagination,
  ResultCount,
  SelectField,
} from '@/website/listing/components'
import { MethodNote } from '@/website/listing/MethodNote'
import { pageMetadata } from '@/website/metadata'
import { findOrganizations } from '@/website/contributors/data'
import { ORGANIZATIONS_COPY, PERIOD_LABELS } from '@/website/contributors/labels'
import {
  normalizeQuery,
  organizationLoader,
  organizationSerializer,
} from '@/website/contributors/params'
import { CONTRIBUTORS_COPY } from '@/website/contributors/labels'

type Args = { searchParams: Promise<SearchParams> }

export async function generateMetadata({ searchParams }: Args): Promise<Metadata> {
  const i18n = initLingui()
  const params = await organizationLoader(searchParams)
  const filtered = Boolean(
    normalizeQuery(params.q) || params.period !== DEFAULT_PERIOD_PARAM,
  )
  return pageMetadata({
    description: i18n._(ORGANIZATIONS_COPY.description),
    noIndex: filtered,
    path: '/organizations',
    title: i18n._(ORGANIZATIONS_COPY.title),
  })
}

export default async function OrganizationsPage({ searchParams }: Args) {
  const i18n = initLingui()
  const params = await organizationLoader(searchParams)
  const filtered = Boolean(
    normalizeQuery(params.q) || params.period !== DEFAULT_PERIOD_PARAM,
  )
  const period = periodFromParam(params.period)
  const result = await findOrganizations(params)
  if (!result.docs.length && result.totalDocs > 0) notFound()

  return (
    <div className="container py-16">
      <ListingHeader
        action={{ href: '/submit/organizations', label: i18n._(ORGANIZATIONS_COPY.create) }}
        description={i18n._(ORGANIZATIONS_COPY.description)}
        note={
          <MethodNote
            href="/about#how-organizations-are-ranked"
            linkLabel={i18n._(ORGANIZATIONS_COPY.methodLink)}
            text={i18n._(ORGANIZATIONS_COPY.method)}
          />
        }
        title={i18n._(ORGANIZATIONS_COPY.title)}
      />
      <FilterForm
        action="/organizations"
        hasActiveFilters={filtered}
        q={params.q}
        searchLabel={i18n._(ORGANIZATIONS_COPY.search)}
      >
        <SelectField
          label={i18n._(CONTRIBUTORS_COPY.period)}
          name="period"
          options={Object.entries(PERIOD_LABELS).map(([value, label]) => ({
            label: i18n._(label),
            value,
          }))}
          value={params.period}
        />
      </FilterForm>
      <ResultCount total={result.totalDocs} />
      {result.docs.length ? (
        <ul className="mt-8 grid gap-4 md:grid-cols-2" data-testid="organizations-list">
          {result.docs.map((org) => {
            const avatar = org.githubLogin
              ? `https://avatars.githubusercontent.com/${org.githubLogin}`
              : null
            return (
              <li key={org.id}>
                <Link
                  className="flex gap-4 rounded-lg border border-border p-4 hover:bg-card"
                  href={`/organizations/${org.slug}`}
                >
                  {avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img alt="" className="size-12 rounded-full" height={48} src={avatar} width={48} />
                  ) : (
                    <div className="flex size-12 items-center justify-center rounded-full bg-muted text-lg font-semibold">
                      {org.name.slice(0, 1)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold">{org.name}</h2>
                    {org.description && (
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                        {org.description}
                      </p>
                    )}
                    <dl className="mt-2 flex flex-wrap gap-4 text-sm">
                      <div>
                        <dt className="inline text-muted-foreground">
                          {i18n._(ORGANIZATIONS_COPY.members)}:{' '}
                        </dt>
                        <dd className="inline tabular-nums">{org.memberCount ?? 0}</dd>
                      </div>
                      {org.githubOwnerType === 'Organization' && (
                        <div>
                          <dt className="inline text-muted-foreground">
                            {i18n._(ORGANIZATIONS_COPY.contributors)}:{' '}
                          </dt>
                          <dd className="inline tabular-nums">{org.contributorCount ?? 0}</dd>
                        </div>
                      )}
                      <div>
                        <dt className="inline text-muted-foreground">
                          {i18n._(ORGANIZATIONS_COPY.rating)}:{' '}
                        </dt>
                        <dd className="inline font-medium tabular-nums">
                          {org.rating?.[period] ?? 0}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline text-muted-foreground">
                          {i18n._(ORGANIZATIONS_COPY.coreScore)}:{' '}
                        </dt>
                        <dd className="inline tabular-nums">{org.coreRating?.[period] ?? 0}</dd>
                      </div>
                    </dl>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <EmptyState filtered={filtered} />
      )}
      <Pagination
        hrefFor={(page) => organizationSerializer('/organizations', { ...params, page })}
        page={result.page ?? 1}
        totalPages={result.totalPages}
      />
    </div>
  )
}
