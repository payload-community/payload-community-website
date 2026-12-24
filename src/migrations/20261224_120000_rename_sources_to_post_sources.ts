import type { MigrateDownArgs, MigrateUpArgs, MongooseAdapter } from '@payloadcms/db-mongodb'

// `mongodb` is a transitive dependency. pnpm does not hoist it, so the image build
// cannot resolve `import type { Db } from 'mongodb'`.
type Db = NonNullable<MongooseAdapter['connection']['db']>

export const PREVIOUS_COLLECTION = 'sources'
export const NEXT_COLLECTION = 'post-sources'
export const PREVIOUS_PREFERENCE_KEY = 'collection-sources'
export const NEXT_PREFERENCE_KEY = 'collection-post-sources'

const nativeDb = (payload: MigrateUpArgs['payload']): Db => {
  const db = (payload.db as unknown as MongooseAdapter).connection.db
  if (!db) throw new Error('MongoDB connection is not ready')
  return db
}

const collectionExists = async (db: Db, name: string): Promise<boolean> =>
  (await db.listCollections({ name }).toArray()).length > 0

export const renamePreferenceKey = (key: string, from: string, to: string): string => {
  if (key === from) return to
  if (key.startsWith(`${from}-`)) return `${to}${key.slice(from.length)}`
  return key
}

const renameCollection = async ({
  db,
  from,
  session,
  to,
}: {
  db: Db
  from: string
  session: MigrateUpArgs['session']
  to: string
}): Promise<void> => {
  const hasFrom = await collectionExists(db, from)
  const hasTo = await collectionExists(db, to)
  if (hasFrom && hasTo) {
    const existing = await db.collection(to).countDocuments({}, { session })
    if (existing > 0) {
      throw new Error(`Cannot rename MongoDB collection ${from} to ${to}: both collections exist`)
    }
    await db.collection(to).drop({ session })
  }
  if (hasFrom) {
    await db.collection(from).rename(to, { session })
  }
}

const renamePreferences = async ({
  db,
  from,
  session,
  to,
}: {
  db: Db
  from: string
  session: MigrateUpArgs['session']
  to: string
}): Promise<void> => {
  const preferences = db.collection('payload-preferences')
  const docs = await preferences.find({}, { session }).toArray()
  for (const doc of docs) {
    if (typeof doc.key !== 'string') continue
    const next = renamePreferenceKey(doc.key, from, to)
    if (next === doc.key) continue
    await preferences.updateOne({ _id: doc._id }, { $set: { key: next } }, { session })
  }
}

const renameLockedDocuments = async ({
  db,
  from,
  session,
  to,
}: {
  db: Db
  from: string
  session: MigrateUpArgs['session']
  to: string
}): Promise<void> => {
  await db
    .collection('payload-locked-documents')
    .updateMany({ 'document.relationTo': from }, { $set: { 'document.relationTo': to } }, { session })
}

const renameSources = async ({
  fromCollection,
  fromPreference,
  payload,
  session,
  toCollection,
  toPreference,
}: {
  fromCollection: string
  fromPreference: string
  payload: MigrateUpArgs['payload']
  session: MigrateUpArgs['session']
  toCollection: string
  toPreference: string
}): Promise<void> => {
  const db = nativeDb(payload)
  await renameCollection({ db, from: fromCollection, session, to: toCollection })
  await renamePreferences({ db, from: fromPreference, session, to: toPreference })
  await renameLockedDocuments({ db, from: fromCollection, session, to: toCollection })
  payload.logger.info({ from: fromCollection, to: toCollection }, 'renamed post sources collection')
}

export async function up({ payload, session }: MigrateUpArgs): Promise<void> {
  await renameSources({
    fromCollection: PREVIOUS_COLLECTION,
    fromPreference: PREVIOUS_PREFERENCE_KEY,
    payload,
    session,
    toCollection: NEXT_COLLECTION,
    toPreference: NEXT_PREFERENCE_KEY,
  })
}

export async function down({ payload, session }: MigrateDownArgs): Promise<void> {
  await renameSources({
    fromCollection: NEXT_COLLECTION,
    fromPreference: NEXT_PREFERENCE_KEY,
    payload,
    session,
    toCollection: PREVIOUS_COLLECTION,
    toPreference: PREVIOUS_PREFERENCE_KEY,
  })
}
