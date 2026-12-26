import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'

import { DEFAULT_PERIOD_PARAM, PERIODS, periodFromParam } from '@/contributors/score'
import { initLingui } from '@/lingui/server'
import { JsonLd } from '@/website/JsonLd'
import { pageMetadata } from '@/website/metadata'
import {
  findOrganizationBySlug,
  findOrganizationContributors,
  findOrganizationMembers,
} from '@/website/contributors/data'
import { ORGANIZATIONS_COPY, PERIOD_LABELS } from '@/website/contributors/labels'
import { getPayloadClient, PUBLIC_READ } from '@/website/queries'
import { profilePath } from '@/users/username'

import { MembershipButton } from './MembershipButton'

type Args = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  try {
    const payload = await getPayloadClient()
    const { docs } = await payload.find({
      ...PUBLIC_READ,
      collection: 'organizations',
      depth: 0,
      limit: 100,
      pagination: false,
    })
    return docs.map((org) => ({ slug: org.slug }))
  } catch {
    return []
  }
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const i18n = initLingui()
  const { slug } = await params
  const org = await findOrganizationBySlug(slug)
  if (!org) return {}
  return pageMetadata({
    description: org.description || i18n._(ORGANIZATIONS_COPY.description),
    path: `/organizations/${org.slug}`,
    title: org.name,
  })
}

export const revalidate = 300

export default async function OrganizationDetailPage({ params }: Args) {
  const i18n = initLingui()
  const { slug } = await params
  const org = await findOrganizationBySlug(slug)
  if (!org) notFound()

  const [memberships, contributions] = await Promise.all([
    findOrganizationMembers(org.id),
    org.githubOwnerType === 'Organization'
      ? findOrganizationContributors(org.id, DEFAULT_PERIOD_PARAM)
      : Promise.resolve([]),
  ])
  const periodKey = periodFromParam(DEFAULT_PERIOD_PARAM)
  const avatar = org.githubLogin
    ? `https://avatars.githubusercontent.com/${org.githubLogin}`
    : null
  const ownerId = typeof org.owner === 'object' ? org.owner?.id : org.owner

  return (
    <article className="container py-16">
      <div className="flex flex-wrap items-start gap-6">
        {avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="" className="size-20 rounded-full" height={80} src={avatar} width={80} />
        ) : (
          <div className="flex size-20 items-center justify-center rounded-full bg-muted text-2xl font-semibold">
            {org.name.slice(0, 1)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-bold">{org.name}</h1>
          {org.description && (
            <p className="mt-2 max-w-2xl text-muted-foreground">{org.description}</p>
          )}
          <div className="mt-4 flex flex-wrap gap-4 text-sm">
            {org.website && (
              <a
                className="hover:underline"
                href={org.website}
                rel="noopener noreferrer"
                target="_blank"
              >
                {org.website.replace(/^https?:\/\//, '')}
              </a>
            )}
            {org.githubLogin && (
              <a
                className="hover:underline"
                href={`https://github.com/${org.githubLogin}`}
                rel="noopener noreferrer"
                target="_blank"
              >
                @{org.githubLogin}
              </a>
            )}
            <Link className="hover:underline" href={`/contributors?org=${org.slug}`}>
              {i18n._(ORGANIZATIONS_COPY.viewContributors)}
            </Link>
          </div>
        </div>
        <MembershipButton
          organizationId={String(org.id)}
          ownerId={ownerId ? String(ownerId) : null}
          slug={org.slug}
        />
      </div>

      <section className="mt-10">
        <h2 className="text-xl font-semibold">{i18n._(ORGANIZATIONS_COPY.rating)}</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-5">
          {PERIODS.map((period) => {
            const param =
              period === 'w1' ? '1w' : period === 'm1' ? '1m' : period === 'm3' ? '3m' : period === 'y1' ? '1y' : 'all'
            return (
              <div className="rounded-lg border border-border p-3" key={period}>
                <dt className="text-sm text-muted-foreground">{i18n._(PERIOD_LABELS[param])}</dt>
                <dd className="text-2xl font-semibold tabular-nums">{org.rating?.[period] ?? 0}</dd>
                <dd className="text-sm text-muted-foreground">
                  {i18n._(ORGANIZATIONS_COPY.coreScore)}: {org.coreRating?.[period] ?? 0}
                </dd>
              </div>
            )
          })}
        </dl>
      </section>

      {org.githubOwnerType === 'Organization' && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">
            {i18n._(ORGANIZATIONS_COPY.contributors)} ({org.contributorCount ?? contributions.length})
          </h2>
          {contributions.length ? (
            <ul className="mt-4 divide-y divide-border" data-testid="org-contributors">
              {contributions.map((row) => {
                const person = typeof row.contributor === 'object' ? row.contributor : null
                if (!person) return null
                return (
                  <li className="flex items-center gap-3 py-3" key={person.id}>
                    {person.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        alt=""
                        className="size-8 rounded-full"
                        height={32}
                        src={person.avatarUrl}
                        width={32}
                      />
                    ) : (
                      <div className="size-8 rounded-full bg-muted" />
                    )}
                    <div className="min-w-0 flex-1">
                      <Link
                        className="font-medium hover:underline"
                        href={profilePath({ id: person.id, login: person.login })}
                      >
                        {person.login}
                      </Link>
                    </div>
                    <div className="text-sm tabular-nums text-muted-foreground">
                      {i18n._(ORGANIZATIONS_COPY.rating)}:{' '}
                      <span className="font-medium text-foreground">
                        {row.totals?.[periodKey]?.score ?? 0}
                      </span>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              {i18n._(ORGANIZATIONS_COPY.noContributors)}
            </p>
          )}
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-xl font-semibold">
          {i18n._(ORGANIZATIONS_COPY.members)} ({org.memberCount ?? memberships.docs.length})
        </h2>
        <ul className="mt-4 divide-y divide-border">
          {memberships.docs.map((membership) => {
            const person = membership.populatedUser
            return (
              <li className="flex items-center gap-3 py-3" key={membership.id}>
                {person?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt=""
                    className="size-8 rounded-full"
                    height={32}
                    src={person.avatarUrl}
                    width={32}
                  />
                ) : (
                  <div className="size-8 rounded-full bg-muted" />
                )}
                <div className="min-w-0 flex-1">
                  {person?.id ? (
                    <Link
                      className="font-medium hover:underline"
                      href={profilePath({
                        githubLogin: person.githubLogin,
                        id: person.id,
                        username: person.username,
                      })}
                    >
                      {person.name || person.githubLogin || i18n._(ORGANIZATIONS_COPY.members)}
                    </Link>
                  ) : (
                    <div className="font-medium">
                      {person?.name || person?.githubLogin || i18n._(ORGANIZATIONS_COPY.members)}
                    </div>
                  )}
                  {person?.githubLogin && (
                    <a
                      className="text-sm text-muted-foreground hover:underline"
                      href={`https://github.com/${person.githubLogin}`}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      @{person.githubLogin}
                    </a>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          description: org.description || undefined,
          name: org.name,
          url: org.website || undefined,
        }}
      />
    </article>
  )
}
