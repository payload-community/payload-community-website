import type { Metadata } from 'next'
import type { SearchParams } from 'nuqs/server'
import React from 'react'

import { listingMetadata } from '@/website/listing/metadata'
import { listingLoaders } from '@/website/listing/params'
import { ProjectsListing } from '@/website/listing/ProjectsListing'

type Args = { searchParams: Promise<SearchParams> }

export async function generateMetadata({ searchParams }: Args): Promise<Metadata> {
  return listingMetadata('projects', await listingLoaders.projects(searchParams))
}

export default async function ProjectsPage({ searchParams }: Args) {
  return <ProjectsListing searchParams={searchParams} section="projects" />
}
