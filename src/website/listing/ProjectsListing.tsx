import { notFound } from 'next/navigation'
import type { SearchParams } from 'nuqs/server'
import React from 'react'

import { PROJECT_TYPES, type ProjectType } from '@/collections/Projects'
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
} from './components'
import { FILTER_LABELS, LISTING_COPY } from './copy'
import { findFilterValues, findListing } from './data'
import { MethodNote } from './MethodNote'
import {
  hasActiveFilters,
  listingHref,
  listingLoaders,
  LISTING_PATHS,
  type ProjectsParams,
  type ProjectTypeListingParams,
} from './params'
import { ProjectTypeCards } from './ProjectTypeCards'
import { projectsQuery } from './where'

const TYPE_LISTING_SECTIONS = {
  builds: 'build',
  examples: 'example',
  plugins: 'plugin',
} as const

type ProjectsListingSection = 'projects' | keyof typeof TYPE_LISTING_SECTIONS

export async function ProjectsListing({
  searchParams,
  section,
}: {
  searchParams: Promise<SearchParams>
  section: ProjectsListingSection
}) {
  const i18n = initLingui()
  const loaded:
    | { lockedType: undefined; params: ProjectsParams }
    | { lockedType: ProjectType; params: ProjectTypeListingParams } =
    section === 'projects'
      ? { lockedType: undefined, params: await listingLoaders.projects(searchParams) }
      : {
          lockedType: TYPE_LISTING_SECTIONS[section],
          params: await listingLoaders[section](searchParams),
        }
  const { lockedType, params } = loaded
  const copy = LISTING_COPY[section]
  const path = LISTING_PATHS[section]
  const filtered = hasActiveFilters(section, params)
  const type = lockedType ?? ('type' in params ? params.type : null)

  const [result, topics] = await Promise.all([
    findListing('projects', projectsQuery({ ...params, type }), params.page),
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
      {section === 'projects' && <ProjectTypeCards />}
      <FilterForm
        action={path}
        hasActiveFilters={filtered}
        q={params.q}
        searchLabel={i18n._(copy.search)}
      >
        {section === 'projects' && (
          <SelectField
            emptyLabel={i18n._(FILTER_LABELS.allTypes)}
            label={i18n._(FILTER_LABELS.type)}
            name="type"
            options={PROJECT_TYPES.map((projectType) => ({
              label: i18n._(PROJECT_TYPE_LABELS[projectType]),
              value: projectType,
            }))}
            value={'type' in params ? params.type : null}
          />
        )}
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
        hrefFor={(page) => listingHref(section, params, page)}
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
