/** Public profile handles: optional username, GitHub login, then document id. */

export const USERNAME_MIN = 2
export const USERNAME_MAX = 39
export const USERNAME_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/
export const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i

export const LINK_TYPES = [
  'github',
  'gitlab',
  'website',
  'x',
  'linkedin',
  'mastodon',
  'other',
] as const
export type ProfileLinkType = (typeof LINK_TYPES)[number]

export const normalizeUsername = (value: unknown): string | null => {
  if (typeof value !== 'string') return null
  const trimmed = value.trim().toLowerCase()
  return trimmed === '' ? null : trimmed
}

export const isObjectId = (value: string): boolean => OBJECT_ID_PATTERN.test(value)

export const usernameProblem = (value: string): string | null => {
  if (isObjectId(value)) return 'Username cannot look like an account id.'
  if (value.length < USERNAME_MIN || value.length > USERNAME_MAX || !USERNAME_PATTERN.test(value)) {
    return 'Use 2–39 letters, numbers or hyphens, starting and ending with a letter or number.'
  }
  return null
}

export const isValidUsername = (value: string): boolean => usernameProblem(value) === null

export type ProfileHandleSource = {
  githubLogin?: string | null
  id: number | string
  login?: string | null
  username?: string | null
}

/** Canonical public handle: username, else GitHub login, else the document id. */
export const profileHandle = (source: ProfileHandleSource): string => {
  const username = normalizeUsername(source.username)
  if (username) return username
  const github = normalizeUsername(source.githubLogin) ?? normalizeUsername(source.login)
  if (github) return github
  return String(source.id)
}

export const profilePath = (source: ProfileHandleSource): string =>
  `/u/${encodeURIComponent(profileHandle(source))}`
