import type { Payload, Where } from 'payload'

import type { Contributor, Organization, Post, Project, Resource, User } from '@/payload-types'
import { lexicalPlaintext } from '@/seed/pageCopy'
import { isObjectId, profileHandle, profilePath } from '@/users/username'

import { getPayloadClient, PUBLIC_READ } from '../queries'

const PROFILE_CONTENT_LIMIT = 12

export type ProfileLink = {
  label?: string | null
  type: string
  url: string
}

export type PublicProfile = {
  avatarUrl: string | null
  bio: User['bio'] | null
  canonicalPath: string
  contributor: Contributor | null
  description: string
  displayName: string
  githubLogin: string | null
  handle: string
  links: ProfileLink[]
  organizations: Organization[]
  posts: Post[]
  projects: Project[]
  resources: Resource[]
  userId: string | null
}

const publicUserSelect = {
  avatarUrl: true,
  bio: true,
  githubLogin: true,
  links: true,
  name: true,
  username: true,
} as const

const findUser = async (payload: Payload, handle: string): Promise<User | null> => {
  const lowered = handle.toLowerCase()
  const or: Where[] = [{ username: { equals: lowered } }, { githubLogin: { equals: handle } }]
  if (handle !== lowered) or.push({ githubLogin: { equals: lowered } })
  if (isObjectId(handle)) or.push({ id: { equals: handle } })

  const { docs } = await payload.find({
    ...PUBLIC_READ,
    collection: 'users',
    depth: 0,
    limit: 1,
    select: publicUserSelect,
    where: { or },
  })
  return (docs[0] as User | undefined) ?? null
}

const findContributor = async (
  payload: Payload,
  handle: string,
  user: User | null,
): Promise<Contributor | null> => {
  const logins = [handle, user?.githubLogin, user?.username]
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter(Boolean)
  const or: Where[] = logins.flatMap((login) => [
    { login: { equals: login } },
    { login: { equals: login.toLowerCase() } },
  ])
  if (isObjectId(handle)) or.push({ id: { equals: handle } })
  if (!or.length) return null

  const { docs } = await payload.find({
    ...PUBLIC_READ,
    collection: 'contributors',
    depth: 1,
    limit: 1,
    where: { or },
  })
  return (docs[0] as Contributor | undefined) ?? null
}

const uniqueOrgs = (contributor: Contributor | null): Organization[] =>
  (contributor?.organizations ?? []).filter(
    (org): org is Organization => typeof org === 'object' && org !== null && !org.hidden,
  )

const githubLink = (login: string | null): ProfileLink | null =>
  login ? { type: 'github', url: `https://github.com/${login}` } : null

export async function findProfile(rawHandle: string): Promise<PublicProfile | null> {
  const handle = decodeURIComponent(rawHandle).trim()
  if (!handle) return null

  const payload = await getPayloadClient()
  const user = await findUser(payload, handle)
  const contributor = await findContributor(payload, handle, user)

  if (!user && !contributor) return null
  if (!user && contributor?.hidden) return null

  const githubLogin = user?.githubLogin || contributor?.login || null
  const displayName = user?.name || user?.username || githubLogin || contributor?.login || String(user?.id ?? contributor?.id)
  const canonical = profilePath({
    githubLogin,
    id: user?.id ?? contributor!.id,
    login: contributor?.login,
    username: user?.username,
  })

  const links: ProfileLink[] = []
  const seen = new Set<string>()
  const pushLink = (link: ProfileLink | null) => {
    if (!link?.url) return
    const key = link.url.replace(/\/$/, '').toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    links.push(link)
  }
  for (const link of user?.links ?? []) {
    if (link?.url) pushLink({ label: link.label, type: link.type, url: link.url })
  }
  pushLink(githubLink(githubLogin))

  const userId = user ? String(user.id) : null
  const [posts, resources, projects] = userId
    ? await Promise.all([
        payload.find({
          ...PUBLIC_READ,
          collection: 'posts',
          depth: 0,
          limit: PROFILE_CONTENT_LIMIT,
          sort: '-date',
          where: {
            and: [
              { createdBy: { equals: userId } },
              { origin: { equals: 'community' } },
              { _status: { equals: 'published' } },
            ],
          },
        }),
        payload.find({
          ...PUBLIC_READ,
          collection: 'resources',
          depth: 0,
          limit: PROFILE_CONTENT_LIMIT,
          sort: '-updatedAt',
          where: { and: [{ createdBy: { equals: userId } }, { _status: { equals: 'published' } }] },
        }),
        payload.find({
          ...PUBLIC_READ,
          collection: 'projects',
          depth: 0,
          limit: PROFILE_CONTENT_LIMIT,
          sort: '-updatedAt',
          where: {
            and: [
              { createdBy: { equals: userId } },
              { _status: { equals: 'published' } },
              { hidden: { not_equals: true } },
            ],
          },
        }),
      ])
    : [null, null, null]

  const bioText = user?.bio ? lexicalPlaintext(user.bio).trim() : ''

  return {
    avatarUrl:
      user?.avatarUrl ||
      contributor?.avatarUrl ||
      (contributor?.githubId ? `https://avatars.githubusercontent.com/u/${contributor.githubId}` : null),
    bio: user?.bio ?? null,
    canonicalPath: canonical,
    contributor: contributor?.hidden ? null : contributor,
    description: bioText || displayName,
    displayName,
    githubLogin,
    handle: profileHandle({
      githubLogin,
      id: user?.id ?? contributor!.id,
      login: contributor?.login,
      username: user?.username,
    }),
    links,
    organizations: uniqueOrgs(contributor?.hidden ? null : contributor),
    posts: (posts?.docs as Post[] | undefined) ?? [],
    projects: (projects?.docs as Project[] | undefined) ?? [],
    resources: (resources?.docs as Resource[] | undefined) ?? [],
    userId,
  }
}
