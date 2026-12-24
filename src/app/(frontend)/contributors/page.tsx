import { Trans } from '@lingui/react/macro'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { SearchParams } from 'nuqs/server'
import React from 'react'

import { DEFAULT_PERIOD_PARAM, periodFromParam } from '@/contributors/score'
import { initLingui } from '@/lingui/server'
import type { Contribution, Contributor, Organization } from '@/payload-types'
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
import {
  findContributionsForProject,
  findContributorProjects,
  findContributors,
  findOrganizationOptions,
} from '@/website/contributors/data'
import { CONTRIBUTORS_COPY, PERIOD_LABELS } from '@/website/contributors/labels'
import {
  contributorLoaders,
  contributorSerializers,
  normalizeQuery,
} from '@/website/contributors/params'

import { ContributorTabs } from './tabs'

type Args = { searchParams: Promise<SearchParams> }

export async function generateMetadata({ searchParams }: Args): Promise<Metadata> {
  const i18n = initLingui()
  const params = await contributorLoaders.ecosystem(searchParams)
  const filtered = Boolean(
    normalizeQuery(params.q) ||
      params.org ||
      params.project ||
      params.period !== DEFAULT_PERIOD_PARAM,
  )
  return pageMetadata({
    description: i18n._(CONTRIBUTORS_COPY.description),
    noIndex: filtered,
    path: '/contributors',
    title: i18n._(CONTRIBUTORS_COPY.title),
  })
}

export default async function ContributorsPage({ searchParams }: Args) {
  const i18n = initLingui()
  const params = await contributorLoaders.ecosystem(searchParams)
  const filtered = Boolean(
    normalizeQuery(params.q) ||
      params.org ||
      params.project ||
      params.period !== DEFAULT_PERIOD_PARAM,
  )
  const period = periodFromParam(params.period)

  const [projects, orgs, result] = await Promise.all([
    findContributorProjects(),
    findOrganizationOptions(),
    params.project
      ? findContributionsForProject(params)
      : findContributors('ecosystem', params),
  ])
  if (!result.docs.length && result.totalDocs > 0) notFound()

  const hrefFor = (page: number) =>
    contributorSerializers.ecosystem('/contributors', { ...params, page })

  return (
    <div className="container py-16">
      <ListingHeader
        description={i18n._(CONTRIBUTORS_COPY.description)}
        note={
          <MethodNote
            href="/about#how-contributions-are-rated"
            linkLabel={i18n._(CONTRIBUTORS_COPY.methodLink)}
            text={i18n._(CONTRIBUTORS_COPY.method)}
          />
        }
        title={i18n._(CONTRIBUTORS_COPY.title)}
      />
      <ContributorTabs active="ecosystem" />
      <FilterForm
        action="/contributors"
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
        {projects.length > 0 && (
          <SelectField
            emptyLabel={i18n._(CONTRIBUTORS_COPY.allProjects)}
            label={i18n._(CONTRIBUTORS_COPY.project)}
            name="project"
            options={projects}
            value={params.project}
          />
        )}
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
        <ol className="mt-8 divide-y divide-border" data-testid="contributors-list">
          {result.docs.map((doc, index) => {
            const contributor = params.project
              ? ((doc as Contribution).contributor as Contributor)
              : (doc as Contributor)
            const score = params.project
              ? ((doc as Contribution).totals?.[period]?.score ?? 0)
              : (contributor.stats?.ecosystem?.[period]?.score ?? 0)
            const commits = params.project
              ? ((doc as Contribution).totals?.[period]?.commits ?? 0)
              : (contributor.stats?.ecosystem?.[period]?.commits ?? 0)
            const pullRequests = params.project
              ? ((doc as Contribution).totals?.[period]?.pullRequests ?? 0)
              : (contributor.stats?.ecosystem?.[period]?.pullRequests ?? 0)
            const reviews = params.project
              ? ((doc as Contribution).totals?.[period]?.reviews ?? 0)
              : (contributor.stats?.ecosystem?.[period]?.reviews ?? 0)
            const projectsCount = params.project
              ? 1
              : (contributor.stats?.ecosystem?.[period]?.projects ?? 0)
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
                  src={contributor.avatarUrl || `https://avatars.githubusercontent.com/u/${contributor.githubId}`}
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
                      <Link className="hover:underline" href={`/organizations/${org.slug}`} key={org.id}>
                        {org.name}
                      </Link>
                    ))}
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-5">
                  <div>
                    <dt className="text-muted-foreground">{i18n._(CONTRIBUTORS_COPY.score)}</dt>
                    <dd className="font-semibold tabular-nums">{score}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{i18n._(CONTRIBUTORS_COPY.commits)}</dt>
                    <dd className="tabular-nums">{commits}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{i18n._(CONTRIBUTORS_COPY.pullRequests)}</dt>
                    <dd className="tabular-nums">{pullRequests}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{i18n._(CONTRIBUTORS_COPY.reviews)}</dt>
                    <dd className="tabular-nums">{reviews}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{i18n._(CONTRIBUTORS_COPY.projects)}</dt>
                    <dd className="tabular-nums">{projectsCount}</dd>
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
