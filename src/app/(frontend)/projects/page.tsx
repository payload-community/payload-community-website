import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { SearchParams } from 'nuqs/server'
import React from 'react'

import { PROJECT_TYPES } from '@/collections/Projects'
import { initLingui } from '@/lingui/server'
import { ProjectCard } from '@/website/cards'
import { PROJECT_TYPE_LABELS } from '@/website/labels'
import {
  EmptyState,
  FilterForm,
  ItemListJsonLd,
  ListingGrid,
  ListingHeader,
  Pagination,
  ResultCount,
  SelectField,
} from '@/website/listing/components'
import { FILTER_LABELS, LISTING_COPY } from '@/website/listing/copy'
import { MethodNote } from '@/website/listing/MethodNote'
import { findFilterValues, findListing } from '@/website/listing/data'
import { listingMetadata } from '@/website/listing/metadata'
import { hasActiveFilters, listingHref, listingLoaders } from '@/website/listing/params'
import { projectsQuery } from '@/website/listing/where'

type Args = { searchParams: Promise<SearchParams> }

export async function generateMetadata({ searchParams }: Args): Promise<Metadata> {
  return listingMetadata('projects', await listingLoaders.projects(searchParams))
}

export default async function ProjectsPage({ searchParams }: Args) {
  const i18n = initLingui()
  const params = await listingLoaders.projects(searchParams)
  const copy = LISTING_COPY.projects
  const filtered = hasActiveFilters('projects', params)

  const [result, topics] = await Promise.all([
    findListing('projects', projectsQuery(params), params.page),
    findFilterValues('projects', 'topics'),
  ])
  if (!result.docs.length && result.totalDocs > 0) notFound()

  return (
    <div className="container py-16">
      <ListingHeader
        action={{ href: '/submit/projects', label: i18n._(copy.submit) }}
        description={i18n._(copy.description)}
        note={
          copy.method && copy.methodLink ? (
            <MethodNote
              href="/about#how-projects-are-collected"
              linkLabel={i18n._(copy.methodLink)}
              text={i18n._(copy.method)}
            />
          ) : undefined
        }
        title={i18n._(copy.title)}
      />
      <FilterForm
        action="/projects"
        hasActiveFilters={filtered}
        q={params.q}
        searchLabel={i18n._(copy.search)}
      >
        <SelectField
          emptyLabel={i18n._(FILTER_LABELS.allTypes)}
          label={i18n._(FILTER_LABELS.type)}
          name="type"
          options={PROJECT_TYPES.map((type) => ({
            label: i18n._(PROJECT_TYPE_LABELS[type]),
            value: type,
          }))}
          value={params.type}
        />
        {topics.length > 0 && (
          <SelectField
            emptyLabel={i18n._(FILTER_LABELS.allTopics)}
            label={i18n._(FILTER_LABELS.topic)}
            name="topic"
            options={topics.map((topic) => ({ label: topic, value: topic }))}
            value={params.topic}
          />
        )}
        <SelectField
          label={i18n._(FILTER_LABELS.sort)}
          name="sort"
          options={[
            { label: i18n._(FILTER_LABELS.stars), value: 'stars' },
            { label: i18n._(FILTER_LABELS.updated), value: 'updated' },
          ]}
          value={params.sort}
        />
      </FilterForm>
      <ResultCount total={result.totalDocs} />
      {result.docs.length ? (
        <ListingGrid testId="projects-list">
          {result.docs.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </ListingGrid>
      ) : (
        <EmptyState filtered={filtered} />
      )}
      <Pagination
        hrefFor={(page) => listingHref('projects', params, page)}
        page={result.page ?? 1}
        totalPages={result.totalPages}
      />
      <ItemListJsonLd
        items={result.docs.map((project) => ({
          name: project.name,
          url: `/projects/${project.slug}`,
        }))}
        name={i18n._(copy.title)}
        startIndex={result.pagingCounter}
      />
    </div>
  )
}
