import type { CollectionAfterReadHook, Field } from 'payload'

type PublicUser = {
  avatarUrl: string | null
  githubLogin: string | null
  id: string
  name: string | null
  username: string | null
}

export const populatedUserField: Field = {
  name: 'populatedUser',
  type: 'group',
  admin: { hidden: true },
  fields: [
    { name: 'id', type: 'text' },
    { name: 'name', type: 'text' },
    { name: 'avatarUrl', type: 'text' },
    { name: 'githubLogin', type: 'text' },
    { name: 'username', type: 'text' },
  ],
  virtual: true,
}

const CACHE_KEY = 'plcPublicOrgUsers'

/** Expose the member's public profile (anonymous readers cannot read `users`). */
export const populateMemberUser: CollectionAfterReadHook = async ({ doc, req }) => {
  const userId = typeof doc?.user === 'object' ? doc.user?.id : doc?.user
  if (!userId) return doc

  const cache = (req.context[CACHE_KEY] ??= new Map()) as Map<string, Promise<PublicUser | null>>
  const key = String(userId)
  if (!cache.has(key)) {
    cache.set(
      key,
      req.payload
        .findByID({
          collection: 'users',
          depth: 0,
          disableErrors: true,
          id: userId,
          overrideAccess: true,
          req,
          select: { avatarUrl: true, githubLogin: true, name: true, username: true },
        })
        .then((user) =>
          user
            ? {
                avatarUrl: user.avatarUrl ?? null,
                githubLogin: user.githubLogin ?? null,
                id: String(user.id),
                name: user.name ?? null,
                username: user.username ?? null,
              }
            : null,
        ),
    )
  }

  return { ...doc, populatedUser: await cache.get(key) }
}
