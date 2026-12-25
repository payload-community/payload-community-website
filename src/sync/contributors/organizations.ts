import type { Payload } from 'payload'
import { slugify } from 'payload/shared'

import type { Organization, Project } from '@/payload-types'

import { SYNC_CONTEXT, changedFields, updateSyncedEntry } from '../write'
import { createGitHubClient, type GitHubClient } from '../projects/github'
import { githubFields } from '../projects/mapper'

const ownerLoginFromFullName = (fullName: string | null | undefined): string | null => {
  if (!fullName) return null
  const [owner] = fullName.toLowerCase().split('/')
  return owner || null
}

async function publishedProjects(payload: Payload): Promise<Project[]> {
  const { docs } = await payload.find({
    collection: 'projects',
    depth: 0,
    draft: false,
    overrideAccess: true,
    pagination: false,
    where: {
      and: [
        { _status: { equals: 'published' } },
        { hidden: { not_equals: true } },
        { isFork: { not_equals: true } },
        { fullName: { exists: true } },
      ],
    },
  })
  return docs as Project[]
}

async function backfillOwnerFields(
  payload: Payload,
  projects: Project[],
  github: GitHubClient,
): Promise<Project[]> {
  const next: Project[] = []
  for (const project of projects) {
    if (project.ownerType && project.ownerLogin) {
      next.push(project)
      continue
    }
    if (!project.fullName) {
      next.push(project)
      continue
    }
    try {
      const repo = await github.getRepo(project.fullName)
      if (!repo) {
        next.push(project)
        continue
      }
      const fields = githubFields(repo)
      await updateSyncedEntry(payload, 'projects', project.id, {
        ownerLogin: fields.ownerLogin,
        ownerType: fields.ownerType,
      })
      next.push({ ...project, ownerLogin: fields.ownerLogin, ownerType: fields.ownerType })
    } catch (err) {
      payload.logger.error(
        { err: err instanceof Error ? err.message : String(err), fullName: project.fullName },
        'sync contributors: owner type lookup failed',
      )
      next.push(project)
    }
  }
  return next
}

async function upsertImportedOrganization(
  payload: Payload,
  login: string,
  existing: Organization | undefined,
): Promise<Organization> {
  if (!existing) {
    return (await payload.create({
      collection: 'organizations',
      context: SYNC_CONTEXT,
      data: {
        githubLogin: login,
        githubOwnerType: 'Organization',
        hidden: false,
        name: login,
        origin: 'imported',
        slug: slugify(login) ?? login,
      },
      depth: 0,
      overrideAccess: true,
    })) as Organization
  }

  const data: Record<string, unknown> = {
    githubLogin: login,
    githubOwnerType: 'Organization',
    hidden: false,
  }
  if (!existing.origin) data.origin = existing.owner ? 'manual' : 'imported'
  const changes = changedFields(existing, data)
  if (!Object.keys(changes).length) return existing
  return (await payload.update({
    collection: 'organizations',
    context: SYNC_CONTEXT,
    data: changes,
    depth: 0,
    id: existing.id,
    overrideAccess: true,
  })) as unknown as Organization
}

/**
 * Create or refresh portal organizations for GitHub Organization owners of published projects.
 * Returns a map of lower-case GitHub login → organization id.
 */
export async function syncGitHubOrganizations(
  payload: Payload,
  github: GitHubClient = createGitHubClient(process.env.GITHUB_TOKEN, payload.logger),
): Promise<Map<string, string>> {
  const projects = await backfillOwnerFields(payload, await publishedProjects(payload), github)
  const logins = new Set<string>()
  for (const project of projects) {
    if (project.ownerType !== 'Organization') continue
    const login = (project.ownerLogin || ownerLoginFromFullName(project.fullName))?.toLowerCase()
    if (login) logins.add(login)
  }

  const { docs: existingOrgs } = await payload.find({
    collection: 'organizations',
    depth: 0,
    overrideAccess: true,
    pagination: false,
  })
  const byLogin = new Map(
    (existingOrgs as Organization[])
      .filter((org) => org.githubLogin)
      .map((org) => [org.githubLogin!.toLowerCase(), org]),
  )

  const idByLogin = new Map<string, string>()
  for (const login of [...logins].sort()) {
    const org = await upsertImportedOrganization(payload, login, byLogin.get(login))
    idByLogin.set(login, String(org.id))
    byLogin.set(login, org)
  }

  for (const org of existingOrgs as Organization[]) {
    if (org.origin !== 'imported' || org.hidden) continue
    const login = org.githubLogin?.toLowerCase()
    if (login && logins.has(login)) continue
    await payload.update({
      collection: 'organizations',
      context: SYNC_CONTEXT,
      data: { hidden: true },
      depth: 0,
      id: org.id,
      overrideAccess: true,
    })
  }

  return idByLogin
}

export const organizationIdForProject = (
  project: Pick<Project, 'fullName' | 'ownerLogin' | 'ownerType'> | null | undefined,
  orgIds: Map<string, string>,
): string | null => {
  if (!project || project.ownerType !== 'Organization') return null
  const login = (project.ownerLogin || ownerLoginFromFullName(project.fullName))?.toLowerCase()
  return login ? (orgIds.get(login) ?? null) : null
}
