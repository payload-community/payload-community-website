import { Trans } from '@lingui/react/macro'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import React from 'react'

import { Badge } from '@/components/ui/badge'
import { initLingui } from '@/lingui/server'
import { TagList } from '@/website/cards'
import {
  Avatar,
  BackLink,
  DetailSection,
  ExternalButton,
  FactList,
  InstallBox,
  SubmittedBy,
} from '@/website/detail-components'
import { entrySlugs, findEntryBySlug } from '@/website/detail'
import { FACT_LABELS } from '@/website/detail-labels'
import { formatDate, hostOf } from '@/website/format'
import { JsonLd } from '@/website/JsonLd'
import { PROJECT_TYPE_LABELS } from '@/website/labels'
import { absoluteUrl, pageMetadata } from '@/website/metadata'

export const revalidate = 300

type Args = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return entrySlugs('projects')
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params
  const project = await findEntryBySlug('projects', slug)
  if (!project) return {}
  return pageMetadata({
    description: project.description,
    image: project.ownerAvatarUrl,
    path: `/projects/${project.slug}`,
    title: project.name,
  })
}

const npmUrl = (packageName: string) => `https://www.npmjs.com/package/${packageName}`

export default async function ProjectPage({ params }: Args) {
  const i18n = initLingui()
  const { slug } = await params
  const project = await findEntryBySlug('projects', slug)
  if (!project) notFound()

  const path = `/projects/${project.slug}`
  const number = (value: number | null | undefined) =>
    value == null ? null : new Intl.NumberFormat(i18n.locale).format(value)
  const homepage = project.homepage ? (
    <a className="underline" href={project.homepage} rel="noopener noreferrer" target="_blank">
      {hostOf(project.homepage)}
    </a>
  ) : null

  return (
    <article className="container max-w-3xl py-16" data-testid="project-detail">
      <BackLink href="/projects">
        <Trans comment="Back link on a project page">All projects</Trans>
      </BackLink>
      <header className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <Avatar size={56} url={project.ownerAvatarUrl} />
          <div>
            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{project.name}</h1>
            {project.fullName && <p className="text-muted-foreground">{project.fullName}</p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{i18n._(PROJECT_TYPE_LABELS[project.type])}</Badge>
          {project.archived && (
            <Badge variant="destructive">
              <Trans comment="Badge: the GitHub repository is archived (read-only)">Archived</Trans>
            </Badge>
          )}
          {project.isFork && (
            <Badge variant="outline">
              <Trans comment="Badge: the repository is a fork of another repository">Fork</Trans>
            </Badge>
          )}
        </div>
        {project.origin === 'manual' && <SubmittedBy author={project.populatedAuthor} />}
      </header>

      <div className="my-8 flex flex-wrap gap-3">
        {project.repositoryUrl && (
          <ExternalButton href={project.repositoryUrl} testId="view-repository">
            <Trans comment="Main button on a project page">View repository</Trans>
          </ExternalButton>
        )}
        {project.npmPackage && (
          <ExternalButton href={npmUrl(project.npmPackage)} variant="outline">
            <Trans comment="Button on a project page">View on npm</Trans>
          </ExternalButton>
        )}
      </div>

      <div className="flex flex-col gap-10">
        <p className="whitespace-pre-line text-lg leading-relaxed">{project.description}</p>
        <TagList tags={project.topics} />

        {project.npmPackage && (
          <DetailSection title={i18n._(FACT_LABELS.npmPackage)}>
            <InstallBox packageName={project.npmPackage} />
            <FactList
              facts={[
                { label: i18n._(FACT_LABELS.latestVersion), value: project.npmLatestVersion },
                {
                  label: i18n._(FACT_LABELS.weeklyDownloads),
                  value: number(project.npmWeeklyDownloads),
                },
                {
                  label: i18n._(FACT_LABELS.lastPublished),
                  value: formatDate(i18n.locale, project.npmLastPublishedAt),
                },
              ]}
            />
          </DetailSection>
        )}

        <DetailSection title={i18n._(FACT_LABELS.repository)}>
          <FactList
            facts={[
              { label: i18n._(FACT_LABELS.stars), value: number(project.stars) },
              { label: i18n._(FACT_LABELS.forks), value: number(project.forks) },
              { label: i18n._(FACT_LABELS.license), value: project.license },
              {
                label: i18n._(FACT_LABELS.githubCreated),
                value: formatDate(i18n.locale, project.githubCreatedAt),
              },
              {
                label: i18n._(FACT_LABELS.lastPushed),
                value: formatDate(i18n.locale, project.lastPushedAt),
              },
              { label: i18n._(FACT_LABELS.homepage), value: homepage },
              {
                label: i18n._(FACT_LABELS.added),
                value: formatDate(i18n.locale, project.createdAt),
              },
            ]}
          />
        </DetailSection>
      </div>

      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareSourceCode',
          codeRepository: project.repositoryUrl ?? undefined,
          dateCreated: project.githubCreatedAt ?? project.createdAt,
          dateModified: project.lastPushedAt ?? project.updatedAt,
          description: project.description,
          keywords: project.topics?.join(', ') || undefined,
          license: project.license ?? undefined,
          mainEntityOfPage: absoluteUrl(path),
          name: project.name,
          url: project.homepage ?? project.repositoryUrl ?? absoluteUrl(path),
        }}
      />
    </article>
  )
}
