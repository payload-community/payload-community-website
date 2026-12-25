import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import type { CollectionListBlock as CollectionListProps, Post, Project } from '@/payload-types'
import { PostCard, ProjectCard } from '@/website/cards'
import { COLLECTION_LIST_SORT_FIELDS, getPayloadClient, PUBLIC_READ } from '@/website/queries'

import { isProjectType } from './config'

export const CollectionListBlock: React.FC<CollectionListProps> = async ({
  heading,
  limit,
  link,
  projectType,
  relationTo,
  sort,
}) => {
  const payload = await getPayloadClient()
  const { docs } = await payload.find({
    ...PUBLIC_READ,
    collection: relationTo,
    depth: 1,
    limit: limit || 6,
    pagination: false,
    sort: COLLECTION_LIST_SORT_FIELDS[relationTo][sort] ?? '-createdAt',
    ...(relationTo === 'projects' && isProjectType(projectType)
      ? { where: { type: { equals: projectType } } }
      : {}),
  })

  if (!docs.length) return null

  const testId =
    relationTo === 'projects' && isProjectType(projectType)
      ? `collection-list-projects-${projectType}`
      : `collection-list-${relationTo}`

  return (
    <section className="container" data-testid={testId}>
      <div className="mb-6 flex items-baseline justify-between gap-4">
        {heading && <h2 className="text-2xl font-semibold">{heading}</h2>}
        {link?.href && link.label && (
          <Link
            className="inline-flex items-center gap-1 text-sm font-medium hover:underline"
            href={link.href}
          >
            {link.label}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        )}
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {docs.map((doc) => (
          <li key={doc.id}>
            {relationTo === 'posts' && <PostCard post={doc as Post} />}
            {relationTo === 'projects' && <ProjectCard project={doc as Project} />}
          </li>
        ))}
      </ul>
    </section>
  )
}
