import type { MigrateDownArgs, MigrateUpArgs, MongooseAdapter } from '@payloadcms/db-mongodb'

import { isValidUsername, normalizeUsername } from '../users/username'

/** Unique-when-set `users.username` (ADR-024) and a GitHub-login backfill. */
const nativeCollection = (payload: MigrateUpArgs['payload'], slug: string) =>
  (payload.db as unknown as MongooseAdapter).collections[slug].collection

export async function up({ payload, session }: MigrateUpArgs): Promise<void> {
  const users = nativeCollection(payload, 'users')
  await users.createIndex(
    { username: 1 },
    {
      name: 'uniq_username',
      partialFilterExpression: { username: { $type: 'string' } },
      session,
      unique: true,
    },
  )

  const cursor = users.find(
    {
      githubLogin: { $type: 'string' },
      $or: [{ username: { $exists: false } }, { username: null }, { username: '' }],
    },
    { session },
  )

  for await (const user of cursor) {
    const login = normalizeUsername(user.githubLogin)
    if (!login || !isValidUsername(login)) continue
    const clash = await users.findOne(
      {
        _id: { $ne: user._id },
        $or: [{ username: login }, { githubLogin: login }],
      },
      { session },
    )
    if (clash) continue
    await users.updateOne({ _id: user._id }, { $set: { username: login } }, { session })
  }
}

export async function down({ payload, session }: MigrateDownArgs): Promise<void> {
  await nativeCollection(payload, 'users')
    .dropIndex('uniq_username', { session })
    .catch(() => undefined)
}
