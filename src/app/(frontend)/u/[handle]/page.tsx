import { Trans } from '@lingui/react/macro'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import React from 'react'

import RichText from '@/components/RichText'
import { initLingui } from '@/lingui/server'
import { Avatar, BackLink } from '@/website/detail-components'
import { JsonLd } from '@/website/JsonLd'
import { pageMetadata } from '@/website/metadata'
import { findProfile } from '@/website/profiles/data'

export const revalidate = 300

type Args = { params: Promise<{ handle: string }> }

const LINK_LABELS: Record<string, string> = {
  // Brand names stay as-is.
  /* eslint-disable lingui/no-unlocalized-strings */
  github: 'GitHub',
  gitlab: 'GitLab',
  linkedin: 'LinkedIn',
  mastodon: 'Mastodon',
  other: 'Link',
  website: 'Website',
  x: 'X',
  /* eslint-enable lingui/no-unlocalized-strings */
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { handle } = await params
  const profile = await findProfile(handle)
  if (!profile) return {}
  return pageMetadata({
    description: profile.description,
    image: profile.avatarUrl,
    path: profile.canonicalPath,
    title: profile.displayName,
  })
}

export default async function ProfilePage({ params }: Args) {
  initLingui()
  const { handle } = await params
  const profile = await findProfile(handle)
  if (!profile) notFound()
  if (decodeURIComponent(handle) !== profile.handle) redirect(profile.canonicalPath)

  const stats = profile.contributor?.stats
  const ecosystem = stats?.ecosystem?.y1
  const core = stats?.core?.y1

  return (
    <article className="container max-w-3xl py-16" data-testid="profile-page">
      <BackLink href="/contributors">
        <Trans comment="Back link on a profile page">All contributors</Trans>
      </BackLink>
      <header className="flex flex-wrap items-start gap-6">
        {profile.avatarUrl ? (
          <Avatar size={80} url={profile.avatarUrl} />
        ) : (
          <div className="flex size-20 items-center justify-center rounded-full bg-muted text-2xl font-semibold">
            {profile.displayName.slice(0, 1)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-semibold tracking-tight">{profile.displayName}</h1>
          <p className="mt-1 text-muted-foreground">@{profile.handle}</p>
          {profile.contributor?.isMember && (
            <p className="mt-2 text-sm text-success">
              <Trans>Member</Trans>
            </p>
          )}
        </div>
      </header>

      {profile.bio && (
        <div className="mt-8" data-testid="profile-bio">
          <RichText data={profile.bio} enableGutter={false} />
        </div>
      )}

      {profile.links.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">
            <Trans>Links</Trans>
          </h2>
          <ul className="mt-3 flex flex-wrap gap-3" data-testid="profile-links">
            {profile.links.map((link) => (
              <li key={link.url}>
                <a
                  className="hover:underline"
                  href={link.url}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {link.label || LINK_LABELS[link.type] || link.url.replace(/^https?:\/\//, '')}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {profile.organizations.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">
            <Trans>Organizations</Trans>
          </h2>
          <ul className="mt-3 flex flex-wrap gap-3" data-testid="profile-organizations">
            {profile.organizations.map((org) => (
              <li key={org.id}>
                <Link className="hover:underline" href={`/organizations/${org.slug}`}>
                  {org.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {profile.contributor && (ecosystem || core) && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">
            <Trans>Contributions</Trans>
          </h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            {ecosystem && (
              <div className="rounded-lg border border-border p-4">
                <dt className="text-sm text-muted-foreground">
                  <Trans>Ecosystem, last year</Trans>
                </dt>
                <dd className="text-2xl font-semibold tabular-nums">{ecosystem.score ?? 0}</dd>
              </div>
            )}
            {core && (
              <div className="rounded-lg border border-border p-4">
                <dt className="text-sm text-muted-foreground">
                  <Trans>Payload core, last year</Trans>
                </dt>
                <dd className="text-2xl font-semibold tabular-nums">{core.score ?? 0}</dd>
              </div>
            )}
          </dl>
        </section>
      )}

      {profile.posts.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">
            <Trans>Posts</Trans>
          </h2>
          <ul className="mt-3 divide-y divide-border" data-testid="profile-posts">
            {profile.posts.map((post) => (
              <li className="py-2" key={post.id}>
                <Link className="hover:underline" href={`/news/${post.slug}`}>
                  {post.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {profile.resources.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">
            <Trans>Resources</Trans>
          </h2>
          <ul className="mt-3 divide-y divide-border">
            {profile.resources.map((resource) => (
              <li className="py-2" key={resource.id}>
                <Link className="hover:underline" href={`/resources/${resource.slug}`}>
                  {resource.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {profile.projects.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">
            <Trans>Projects</Trans>
          </h2>
          <ul className="mt-3 divide-y divide-border">
            {profile.projects.map((project) => (
              <li className="py-2" key={project.id}>
                <Link className="hover:underline" href={`/projects/${project.slug}`}>
                  {project.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Person',
          image: profile.avatarUrl || undefined,
          name: profile.displayName,
          sameAs: profile.links.map((link) => link.url),
          url: profile.canonicalPath,
        }}
      />
    </article>
  )
}
