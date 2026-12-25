import { Plural, Trans, useLingui } from '@lingui/react/macro'
import { Download, ExternalLink, GitFork, Star } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Media } from '@/components/Media'
import { Badge } from '@/components/ui/badge'
import type { Post, Project, Resource } from '@/payload-types'
import { cn } from '@/utilities/ui'

import { formatCompactNumber, formatDate, hostOf } from './format'
import { useProjectTypeLabel, useResourceTypeLabel } from './labels'

const CardShell: React.FC<{
  children: React.ReactNode
  className?: string
  testId: string
}> = ({ children, className, testId }) => (
  <article
    className={cn(
      'relative flex h-full flex-col gap-3 rounded-lg border border-border bg-card p-5 shadow-sm transition-colors hover:border-foreground/30 focus-within:ring-2 focus-within:ring-ring',
      className,
    )}
    data-testid={testId}
  >
    {children}
  </article>
)

/** The title link covers the whole card; other links inside need `relative z-10`. */
const CardTitle: React.FC<{ children: React.ReactNode; external?: boolean; href: string }> = ({
  children,
  external,
  href,
}) => (
  <h3 className="text-lg font-semibold leading-snug">
    {external ? (
      <a
        className="after:absolute after:inset-0 hover:underline focus:outline-none"
        href={href}
        rel="noopener noreferrer"
        target="_blank"
      >
        {children}
        <ExternalLink aria-hidden className="ml-1 inline size-4 align-baseline opacity-60" />
      </a>
    ) : (
      <Link className="after:absolute after:inset-0 hover:underline focus:outline-none" href={href}>
        {children}
      </Link>
    )}
  </h3>
)

export const TagList: React.FC<{ tags?: string[] | null }> = ({ tags }) => {
  const { t } = useLingui()
  if (!tags?.length) return null
  return (
    <ul
      aria-label={t({ comment: 'Accessible name of the list of tags on a card', message: 'Tags' })}
      className="flex flex-wrap gap-1.5"
    >
      {tags.map((tag) => (
        <li key={tag}>
          <Badge className="font-normal" variant="secondary">
            {tag}
          </Badge>
        </li>
      ))}
    </ul>
  )
}

const Meta: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
    {children}
  </div>
)

export const postHref = (post: Pick<Post, 'origin' | 'slug' | 'url'>) =>
  post.origin === 'imported' && post.url ? post.url : `/news/${post.slug}`

export const PostCard: React.FC<{ post: Post }> = ({ post }) => {
  const { i18n } = useLingui()
  const imported = post.origin === 'imported'
  const sourceName = typeof post.source === 'object' ? post.source?.name : null
  const authorName = post.populatedAuthor?.name
  const date = formatDate(i18n.locale, post.date ?? post.createdAt)
  const image = typeof post.image === 'object' ? post.image : null

  return (
    <CardShell className="p-0" testId="post-card">
      {image && (
        <Media
          className="aspect-[1200/630] overflow-hidden rounded-t-lg"
          imgClassName="h-full w-full object-cover"
          resource={image as never}
          size="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
        />
      )}
      <div className="flex flex-1 flex-col gap-3 p-5 pt-0 first:pt-5">
        <CardTitle external={imported} href={postHref(post)}>
          {post.title}
        </CardTitle>
        {post.summary && <p className="line-clamp-3 text-sm">{post.summary}</p>}
        <TagList tags={post.tags} />
        <Meta>
          {date && <time dateTime={post.date ?? post.createdAt}>{date}</time>}
          {imported ? (
            sourceName && (
              <span>
                <Trans comment="Card footer of an imported news post: the site it comes from">
                  on {sourceName}
                </Trans>
              </span>
            )
          ) : (
            <span>
              {authorName ? (
                <Trans comment="Card footer of a community post: who wrote it">
                  by {authorName}
                </Trans>
              ) : (
                <Trans comment="Shown instead of the author's name when the account was deleted">
                  by a former member
                </Trans>
              )}
            </span>
          )}
        </Meta>
      </div>
    </CardShell>
  )
}

export const ResourceCard: React.FC<{ resource: Resource }> = ({ resource }) => {
  const { i18n } = useLingui()
  const typeLabel = useResourceTypeLabel(resource.type)
  const updated = formatDate(i18n.locale, resource.updatedAt)

  return (
    <CardShell testId="resource-card">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Badge variant="outline">{typeLabel}</Badge>
        <span>{hostOf(resource.url)}</span>
      </div>
      <CardTitle href={`/resources/${resource.slug}`}>{resource.title}</CardTitle>
      <p className="line-clamp-3 text-sm">{resource.description}</p>
      <TagList tags={resource.tags} />
      <Meta>
        {updated && (
          <span>
            <Trans comment="Card footer: when the entry was last updated">
              Updated <time dateTime={resource.updatedAt}>{updated}</time>
            </Trans>
          </span>
        )}
      </Meta>
    </CardShell>
  )
}

export const ProjectStats: React.FC<{ project: Project; showForks?: boolean }> = ({
  project,
  showForks,
}) => {
  const { i18n } = useLingui()
  const stars = project.stars ?? 0
  const forks = project.forks ?? 0
  const downloads = project.npmWeeklyDownloads
  const weeklyDownloads = downloads != null ? formatCompactNumber(i18n.locale, downloads) : null

  return (
    <>
      {project.stars != null && (
        <span className="inline-flex items-center gap-1">
          <Star aria-hidden className="size-4" />
          <span aria-hidden>{formatCompactNumber(i18n.locale, stars)}</span>
          <span className="sr-only">
            <Plural one="# GitHub star" other="# GitHub stars" value={stars} />
          </span>
        </span>
      )}
      {showForks && project.forks != null && (
        <span className="inline-flex items-center gap-1">
          <GitFork aria-hidden className="size-4" />
          <span aria-hidden>{formatCompactNumber(i18n.locale, forks)}</span>
          <span className="sr-only">
            <Plural one="# fork" other="# forks" value={forks} />
          </span>
        </span>
      )}
      {downloads != null && (
        <span className="inline-flex items-center gap-1">
          <Download aria-hidden className="size-4" />
          <span aria-hidden>
            <Trans comment="Compact weekly npm downloads, e.g. '1.2K/week'">
              {weeklyDownloads}/week
            </Trans>
          </span>
          <span className="sr-only">
            <Plural
              one="# npm download per week"
              other="# npm downloads per week"
              value={downloads}
            />
          </span>
        </span>
      )}
      {project.npmLatestVersion && <span>v{project.npmLatestVersion}</span>}
    </>
  )
}

export const ProjectCard: React.FC<{ project: Project }> = ({ project }) => {
  const { i18n } = useLingui()
  const typeLabel = useProjectTypeLabel(project.type)
  const created = formatDate(i18n.locale, project.githubCreatedAt ?? project.createdAt)
  const updated = formatDate(i18n.locale, project.lastPushedAt ?? project.updatedAt)

  return (
    <CardShell testId="project-card">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Badge variant="outline">{typeLabel}</Badge>
        {project.fullName && <span>{project.fullName}</span>}
      </div>
      <CardTitle href={`/projects/${project.slug}`}>{project.name}</CardTitle>
      <p className="line-clamp-3 text-sm">{project.description}</p>
      <TagList tags={project.topics} />
      <Meta>
        <ProjectStats project={project} />
      </Meta>
      <div className="flex flex-wrap gap-x-4 text-xs text-muted-foreground">
        {created && (
          <span>
            <Trans comment="Project card: when the project was created">Created {created}</Trans>
          </span>
        )}
        {updated && (
          <span>
            <Trans comment="Project card: when the project's code was last updated">
              Updated {updated}
            </Trans>
          </span>
        )}
      </div>
    </CardShell>
  )
}
