import type { CollectionBeforeChangeHook, CollectionBeforeValidateHook } from 'payload'
import { ValidationError } from 'payload'

import {
  isValidUsername,
  normalizeUsername,
  usernameProblem,
} from '@/users/username'

const fail = (message: string, path = 'username') => {
  throw new ValidationError({
    collection: 'users',
    errors: [{ message, path }],
  })
}

/** Lower-case usernames and turn blanks into null before validation. */
export const normalizeUsernameField: CollectionBeforeValidateHook = ({ data }) => {
  if (!data || !('username' in data)) return data
  data.username = normalizeUsername(data.username)
  return data
}

/**
 * Default an empty username to the GitHub login when that handle is free, and reject
 * usernames that collide with another person's GitHub login.
 */
export const assignAndGuardUsername: CollectionBeforeChangeHook = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  if (!data) return data

  const currentId = originalDoc?.id
  const githubLogin = normalizeUsername(
    data.githubLogin !== undefined ? data.githubLogin : originalDoc?.githubLogin,
  )
  let username =
    data.username !== undefined ? normalizeUsername(data.username) : normalizeUsername(originalDoc?.username)

  if (!username && githubLogin && isValidUsername(githubLogin)) {
    const taken = await handleTaken(req, githubLogin, currentId)
    if (!taken) username = githubLogin
  }

  if (username) {
    const problem = usernameProblem(username)
    if (problem) fail(problem)
    if (await handleTaken(req, username, currentId, githubLogin)) {
      fail('This username is already taken.')
    }
  }

  if (data.username !== undefined || (operation === 'create' && username) || (!originalDoc?.username && username)) {
    data.username = username
  }

  if (Array.isArray(data.links)) {
    data.links = data.links.map((link: { url?: unknown }) => ({
      ...link,
      url: typeof link.url === 'string' ? link.url.trim() : link.url,
    }))
  }

  return data
}

const handleTaken = async (
  req: Parameters<CollectionBeforeChangeHook>[0]['req'],
  handle: string,
  currentId: unknown,
  ownGithubLogin?: string | null,
): Promise<boolean> => {
  const { docs: users } = await req.payload.find({
    collection: 'users',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
    where: {
      and: [
        { or: [{ username: { equals: handle } }, { githubLogin: { equals: handle } }] },
        ...(currentId ? [{ id: { not_equals: currentId } }] : []),
      ],
    },
  })
  if (users[0]) return true

  if (ownGithubLogin && ownGithubLogin === handle) return false

  const { docs: contributors } = await req.payload.find({
    collection: 'contributors',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
    where: { login: { equals: handle } },
  })
  const contributor = contributors[0]
  if (!contributor) return false
  const linkedUser = typeof contributor.user === 'object' ? contributor.user?.id : contributor.user
  return !currentId || String(linkedUser ?? '') !== String(currentId)
}
