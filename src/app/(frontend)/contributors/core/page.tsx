import { Trans } from '@lingui/react/macro'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { SearchParams } from 'nuqs/server'
import React from 'react'

import { DEFAULT_PERIOD_PARAM, periodFromParam } from '@/contributors/score'
import { initLingui } from '@/lingui/server'
import type { Organization } from '@/payload-types'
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
import { findContributors, findOrganizationOptions } from '@/website/contributors/data'
import { CONTRIBUTORS_COPY, PERIOD_LABELS } from '@/website/contributors/labels'
import {
  contributorLoaders,
  contributorSerializers,
  normalizeQuery,
} from '@/website/contributors/params'

import { ContributorTabs } from '../tabs'

type Args = { searchParams: Promise<SearchParams> }

export async function generateMetadata({ searchParams }: Args): Promise<Metadata> {
  const i18n = initLingui()
  const params = await contributorLoaders.core(searchParams)
  const filtered = Boolean(
    normalizeQuery(params.q) || params.org || params.period !== DEFAULT_PERIOD_PARAM,
  )
  return pageMetadata({
    description: i18n._(CONTRIBUTORS_COPY.coreDescription),
    noIndex: filtered,
    path: '/contributors/core',
    title: i18n._(CONTRIBUTORS_COPY.coreTitle),
  })
}

export default async function CoreContributorsPage({ searchParams }: Args) {
  const i18n = initLingui()
  const params = await contributorLoaders.core(searchParams)
  const filtered = Boolean(
    normalizeQuery(params.q) || params.org || params.period !== DEFAULT_PERIOD_PARAM,
  )
  const period = periodFromParam(params.period)

  const [orgs, result] = await Promise.all([
    findOrganizationOptions(),
    findContributors('core', params),
  ])
  if (!result.docs.length && result.totalDocs > 0) notFound()

  const hrefFor = (page: number) =>
    contributorSerializers.core('/contributors/core', { ...params, page })

  return (
    <div className="container py-16">
      <ListingHeader
        description={i18n._(CONTRIBUTORS_COPY.coreDescription)}
        note={
          <MethodNote
            href="/about#how-contributions-are-rated"
            linkLabel={i18n._(CONTRIBUTORS_COPY.methodLink)}
            text={i18n._(CONTRIBUTORS_COPY.coreMethod)}
          />
        }
        title={i18n._(CONTRIBUTORS_COPY.coreTitle)}
      />
      <ContributorTabs active="core" />
      <FilterForm
        action="/contributors/core"
        hasActiveFilters={filtered}
        q={params.q}
        searchLabel={i18n._(CONTRIBUTORS_COPY.search)}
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
        {orgs.length > 0 && (
          <SelectField
            emptyLabel={i18n._(CONTRIBUTORS_COPY.allOrganizations)}
            label={i18n._(CONTRIBUTORS_COPY.organization)}
            name="org"
            options={orgs}
            value={params.org}
          />
        )}
      </FilterForm>
      <ResultCount total={result.totalDocs} />
      {result.docs.length ? (
        <ol className="mt-8 divide-y divide-border" data-testid="contributors-core-list">
          {result.docs.map((contributor, index) => {
            const stats = contributor.stats?.core?.[period]
            const rank = (result.pagingCounter ?? 1) + index
            const orgsList = (contributor.organizations ?? []).filter(
              (o): o is Organization => typeof o === 'object' && o !== null,
            )
            return (
              <li className="flex flex-wrap items-center gap-4 py-4" key={contributor.id}>
                <span className="w-8 text-muted-foreground tabular-nums">{rank}</span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt=""
                  className="size-10 rounded-full"
                  height={40}
                  src={
                    contributor.avatarUrl ||
                    `https://avatars.githubusercontent.com/u/${contributor.githubId}`
                  }
                  width={40}
                />
                <div className="min-w-0 flex-1">
                  <a
                    className="font-medium hover:underline"
                    href={`https://github.com/${contributor.login}`}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {contributor.login}
                  </a>
                  <div className="mt-1 flex flex-wrap gap-2 text-sm text-muted-foreground">
                    {contributor.isMember && (
                      <span className="rounded bg-success/15 px-1.5 text-success">
                        <Trans>Member</Trans>
                      </span>
                    )}
                    {orgsList.map((org) => (
                      <Link
                        className="hover:underline"
                        href={`/organizations/${org.slug}`}
                        key={org.id}
                      >
                        {org.name}
                      </Link>
                    ))}
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-muted-foreground">{i18n._(CONTRIBUTORS_COPY.score)}</dt>
                    <dd className="font-semibold tabular-nums">{stats?.score ?? 0}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{i18n._(CONTRIBUTORS_COPY.commits)}</dt>
                    <dd className="tabular-nums">{stats?.commits ?? 0}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{i18n._(CONTRIBUTORS_COPY.pullRequests)}</dt>
                    <dd className="tabular-nums">{stats?.pullRequests ?? 0}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{i18n._(CONTRIBUTORS_COPY.reviews)}</dt>
                    <dd className="tabular-nums">{stats?.reviews ?? 0}</dd>
                  </div>
                </dl>
              </li>
            )
          })}
        </ol>
      ) : (
        <EmptyState filtered={filtered} />
      )}
      <Pagination hrefFor={hrefFor} page={result.page ?? 1} totalPages={result.totalPages} />
    </div>
  )
}
