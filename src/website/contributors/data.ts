import type { PaginatedDocs, Where } from 'payload'

import {
  DEFAULT_PERIOD_PARAM,
  periodFromParam,
  type PeriodParam,
} from '@/contributors/score'
import type { Contribution, Contributor, Organization } from '@/payload-types'

import { getPayloadClient, PUBLIC_READ } from '../queries'
import { LISTING_PAGE_SIZE } from '../listing/params'
import {
  normalizePage,
  normalizeQuery,
  type CoreParams,
  type EcosystemParams,
  type OrganizationParams,
} from './params'

const scorePath = (scope: 'core' | 'ecosystem', period: PeriodParam) =>
  `stats.${scope}.${periodFromParam(period)}.score`

export async function findContributors(
  scope: 'core' | 'ecosystem',
  params: CoreParams | EcosystemParams,
): Promise<PaginatedDocs<Contributor>> {
  const payload = await getPayloadClient()
  const period = params.period
  const q = normalizeQuery(params.q)
  const and: Where[] = [
    { hidden: { not_equals: true } },
    { [scorePath(scope, period)]: { greater_than: 0 } },
  ]
  if (q) and.push({ login: { like: q } })
  if (params.org) {
    const org = await findOrganizationBySlug(params.org)
    if (org) and.push({ organizations: { contains: org.id } })
    else and.push({ id: { equals: 'impossible' } })
  }

  return (await payload.find({
    ...PUBLIC_READ,
    collection: 'contributors',
    depth: 1,
    limit: LISTING_PAGE_SIZE,
    page: normalizePage(params.page),
    sort: `-${scorePath(scope, period)}`,
    where: { and },
  })) as PaginatedDocs<Contributor>
}

export async function findContributionsForProject(
  params: EcosystemParams,
): Promise<PaginatedDocs<Contribution>> {
  const payload = await getPayloadClient()
  const period = periodFromParam(params.period)
  const q = normalizeQuery(params.q)
  const and: Where[] = [
    { scope: { equals: 'ecosystem' } },
    { [`totals.${period}.score`]: { greater_than: 0 } },
  ]
  if (params.project) {
    const { docs } = await payload.find({
      ...PUBLIC_READ,
      collection: 'projects',
      depth: 0,
      limit: 1,
      where: { slug: { equals: params.project } },
    })
    if (docs[0]) and.push({ project: { equals: docs[0].id } })
    else and.push({ id: { equals: 'impossible' } })
  }
  if (params.org) {
    const org = await findOrganizationBySlug(params.org)
    if (org) and.push({ 'contributor.organizations': { contains: org.id } })
    else and.push({ id: { equals: 'impossible' } })
  }
  if (q) and.push({ 'contributor.login': { like: q } })

  return (await payload.find({
    ...PUBLIC_READ,
    collection: 'contributions',
    depth: 2,
    limit: LISTING_PAGE_SIZE,
    page: normalizePage(params.page),
    sort: `-totals.${period}.score`,
    where: { and },
  })) as PaginatedDocs<Contribution>
}

export async function findOrganizations(
  params: OrganizationParams,
): Promise<PaginatedDocs<Organization>> {
  const payload = await getPayloadClient()
  const period = periodFromParam(params.period)
  const q = normalizeQuery(params.q)
  const and: Where[] = []
  if (q) and.push({ name: { like: q } })

  return (await payload.find({
    ...PUBLIC_READ,
    collection: 'organizations',
    depth: 0,
    limit: LISTING_PAGE_SIZE,
    page: normalizePage(params.page),
    sort: `-rating.${period}`,
    where: and.length ? { and } : undefined,
  })) as PaginatedDocs<Organization>
}

export async function findOrganizationBySlug(slug: string): Promise<Organization | null> {
  const payload = await getPayloadClient()
  const { docs } = await payload.find({
    ...PUBLIC_READ,
    collection: 'organizations',
    depth: 0,
    limit: 1,
    where: { slug: { equals: slug } },
  })
  return (docs[0] as Organization | undefined) ?? null
}

export async function findOrganizationMembers(orgId: string | number) {
  const payload = await getPayloadClient()
  return payload.find({
    ...PUBLIC_READ,
    collection: 'organization-members',
    depth: 0,
    limit: 100,
    pagination: false,
    where: { organization: { equals: orgId } },
  })
}

export async function findOrganizationContributors(
  orgId: string | number,
  period: PeriodParam = DEFAULT_PERIOD_PARAM,
): Promise<Contribution[]> {
  const payload = await getPayloadClient()
  const periodKey = periodFromParam(period)
  const { docs: repos } = await payload.find({
    ...PUBLIC_READ,
    collection: 'contribution-repositories',
    depth: 0,
    pagination: false,
    where: {
      and: [
        { organization: { equals: orgId } },
        { excluded: { not_equals: true } },
        { scope: { equals: 'ecosystem' } },
      ],
    },
  })
  const repoIds = repos.map((repo) => repo.id)
  if (!repoIds.length) return []

  const byContributor = new Map<string, Contribution>()
  const { docs } = await payload.find({
    ...PUBLIC_READ,
    collection: 'contributions',
    depth: 1,
    pagination: false,
    where: {
      and: [
        { repository: { in: repoIds } },
        { [`totals.${periodKey}.score`]: { greater_than: 0 } },
      ],
    },
  })

  for (const row of docs as Contribution[]) {
    const contributor = typeof row.contributor === 'object' ? row.contributor : null
    if (!contributor || contributor.hidden) continue
    const key = String(contributor.id)
    const existing = byContributor.get(key)
    if (!existing) {
      byContributor.set(key, {
        ...row,
        totals: {
          ...row.totals,
          [periodKey]: { ...(row.totals?.[periodKey] ?? { commits: 0, pullRequests: 0, reviews: 0, score: 0 }) },
        },
      })
      continue
    }
    const current = existing.totals?.[periodKey]
    const next = row.totals?.[periodKey]
    existing.totals = {
      ...existing.totals,
      [periodKey]: {
        commits: (current?.commits ?? 0) + (next?.commits ?? 0),
        pullRequests: (current?.pullRequests ?? 0) + (next?.pullRequests ?? 0),
        reviews: (current?.reviews ?? 0) + (next?.reviews ?? 0),
        score: (current?.score ?? 0) + (next?.score ?? 0),
      },
    }
  }

  return [...byContributor.values()].sort(
    (a, b) => (b.totals?.[periodKey]?.score ?? 0) - (a.totals?.[periodKey]?.score ?? 0),
  )
}

export async function findContributorProjects(): Promise<{ label: string; value: string }[]> {
  const payload = await getPayloadClient()
  const result = await payload.findDistinct({
    collection: 'contributions',
    depth: 0,
    field: 'project',
    overrideAccess: false,
    where: { scope: { equals: 'ecosystem' } },
  })
  const ids = result.values
    .map((row) => {
      const value = (row as Record<string, unknown>).project
      return value !== null && typeof value === 'object'
        ? String((value as { id?: unknown }).id ?? value)
        : value
    })
    .filter((value): value is string => typeof value === 'string' && value.length > 0)
  if (!ids.length) return []
  const { docs } = await payload.find({
    ...PUBLIC_READ,
    collection: 'projects',
    depth: 0,
    limit: ids.length,
    pagination: false,
    where: { id: { in: ids } },
  })
  return docs
    .filter((plugin): plugin is typeof plugin & { slug: string } => Boolean(plugin.slug))
    .map((plugin) => ({ label: plugin.name, value: plugin.slug }))
    .sort((a, b) => a.label.localeCompare(b.label))
}

export async function findOrganizationOptions(): Promise<{ label: string; value: string }[]> {
  const payload = await getPayloadClient()
  const { docs } = await payload.find({
    ...PUBLIC_READ,
    collection: 'organizations',
    depth: 0,
    limit: 200,
    pagination: false,
    sort: 'name',
  })
  return docs.map((org) => ({ label: org.name, value: org.slug }))
}
