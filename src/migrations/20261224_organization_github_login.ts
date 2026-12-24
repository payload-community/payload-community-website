import type { MigrateDownArgs, MigrateUpArgs, MongooseAdapter } from '@payloadcms/db-mongodb'

/** Unique-when-set `organizations.githubLogin` (ADR-024, ADR-044). */
const nativeCollection = (payload: MigrateUpArgs['payload'], slug: string) =>
  (payload.db as unknown as MongooseAdapter).collections[slug].collection

export async function up({ payload, session }: MigrateUpArgs): Promise<void> {
  await nativeCollection(payload, 'organizations').createIndex(
    { githubLogin: 1 },
    {
      name: 'uniq_githubLogin',
      partialFilterExpression: { githubLogin: { $type: 'string' } },
      session,
      unique: true,
    },
  )
}

export async function down({ payload, session }: MigrateDownArgs): Promise<void> {
  await nativeCollection(payload, 'organizations')
    .dropIndex('uniq_githubLogin', { session })
    .catch(() => undefined)
}
