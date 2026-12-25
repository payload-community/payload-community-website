import type { MigrateDownArgs, MigrateUpArgs, MongooseAdapter } from '@payloadcms/db-mongodb'

import { renamePreferenceKey } from './20261224_120000_rename_sources_to_post_sources'

type Db = NonNullable<MongooseAdapter['connection']['db']>

export const PREVIOUS_COLLECTION = 'plugins'
export const NEXT_COLLECTION = 'projects'
export const PREVIOUS_VERSIONS = '_plugins_versions'
export const NEXT_VERSIONS = '_projects_versions'
export const PREVIOUS_PREFERENCE_KEY = 'collection-plugins'
export const NEXT_PREFERENCE_KEY = 'collection-projects'

const nativeDb = (payload: MigrateUpArgs['payload']): Db => {
  const db = (payload.db as unknown as MongooseAdapter).connection.db
  if (!db) throw new Error('MongoDB connection is not ready')
  return db
}

const collectionExists = async (db: Db, name: string): Promise<boolean> =>
  (await db.listCollections({ name }).toArray()).length > 0

/**
 * Collection rename/drop are DDL and cannot run inside a MongoDB transaction.
 * Payload still wraps the migration in a session; these calls omit it so a retry
 * can finish after a partial rename.
 */
const renameCollection = async ({
  db,
  from,
  to,
}: {
  db: Db
  from: string
  to: string
}): Promise<void> => {
  const hasFrom = await collectionExists(db, from)
  const hasTo = await collectionExists(db, to)
  if (!hasFrom) return
  if (hasTo) {
    const existing = await db.collection(to).countDocuments()
    if (existing > 0) {
      throw new Error(`Cannot rename MongoDB collection ${from} to ${to}: both collections exist`)
    }
    await db.collection(from).rename(to, { dropTarget: true })
    return
  }
  await db.collection(from).rename(to)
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

const dropPreferences = async ({
  db,
  prefix,
  session,
}: {
  db: Db
  prefix: string
  session: MigrateUpArgs['session']
}): Promise<void> => {
  const preferences = db.collection('payload-preferences')
  const docs = await preferences.find({}, { session }).toArray()
  for (const doc of docs) {
    if (typeof doc.key !== 'string') continue
    if (doc.key === prefix || doc.key.startsWith(`${prefix}-`)) {
      await preferences.deleteOne({ _id: doc._id }, { session })
    }
  }
}

const dropCollectionIfExists = async ({ db, name }: { db: Db; name: string }): Promise<void> => {
  if (await collectionExists(db, name)) await db.collection(name).drop()
}

type NavLink = { label?: string | null; url?: string | null }
type NavItem = { children?: { link?: NavLink }[] | null; link?: NavLink }

const rewriteNavUrl = (url: string | null | undefined): string | null | undefined => {
  if (url === '/plugins') return '/projects'
  return url
}

/** Rewrite Plugins → Projects and drop the Community → Builds child. */
export const rewriteHeaderNav = (navItems: unknown): { changed: boolean; navItems: unknown } => {
  if (!Array.isArray(navItems)) return { changed: false, navItems }
  let changed = false
  const next = (navItems as NavItem[]).map((item) => {
    const url = rewriteNavUrl(item.link?.url)
    const label = item.link?.url === '/plugins' && item.link.label === 'Plugins' ? 'Projects' : item.link?.label
    if (url !== item.link?.url || label !== item.link?.label) changed = true
    const children = Array.isArray(item.children)
      ? item.children.filter((child) => {
          if (child.link?.url === '/builds') {
            changed = true
            return false
          }
          return true
        })
      : item.children
    return {
      ...item,
      children,
      link: item.link ? { ...item.link, label, url } : item.link,
    }
  })
  return { changed, navItems: next }
}

type CollectionListBlock = {
  blockType?: string
  link?: { href?: string | null; label?: string | null }
  projectType?: string | null
  relationTo?: string | null
}

type Section = { href?: string | null; title?: string | null }

const rewriteHref = (href: string | null | undefined): string | null | undefined => {
  if (!href) return href
  if (href === '/plugins' || href.startsWith('/plugins?')) return href.replace('/plugins', '/projects')
  if (href === '/builds' || href.startsWith('/builds?')) return '/projects?type=build'
  return href
}

/** Point homepage collection lists and section links at Projects. */
export const rewritePageLayout = (layout: unknown): { changed: boolean; layout: unknown } => {
  if (!Array.isArray(layout)) return { changed: false, layout }
  let changed = false
  const next = layout.map((block) => {
    if (!block || typeof block !== 'object') return block
    const current = block as CollectionListBlock & { sections?: Section[] }
    if (current.blockType === 'collectionList') {
      const relationTo = current.relationTo
      if (relationTo === 'plugins' || relationTo === 'builds') {
        changed = true
        const href = rewriteHref(current.link?.href)
        return {
          ...current,
          link: current.link ? { ...current.link, href } : current.link,
          projectType: relationTo === 'builds' ? 'build' : 'plugin',
          relationTo: 'projects',
        }
      }
      const href = rewriteHref(current.link?.href)
      if (href !== current.link?.href) {
        changed = true
        return { ...current, link: current.link ? { ...current.link, href } : current.link }
      }
    }
    if (current.blockType === 'sectionsOverview' && Array.isArray(current.sections)) {
      const sections = current.sections
        .filter((section) => {
          if (section.href === '/builds') {
            changed = true
            return false
          }
          return true
        })
        .map((section) => {
          if (section.href === '/plugins') {
            changed = true
            return {
              ...section,
              href: '/projects',
              title: section.title === 'Plugins' ? 'Projects' : section.title,
            }
          }
          return section
        })
      return { ...current, sections }
    }
    return block
  })
  return { changed, layout: next }
}

const rewriteDocuments = async ({
  collection,
  db,
  field,
  rewrite,
  session,
}: {
  collection: string
  db: Db
  field: string
  rewrite: (value: unknown) => { changed: boolean; [key: string]: unknown }
  session: MigrateUpArgs['session']
}): Promise<void> => {
  if (!(await collectionExists(db, collection))) return
  const docs = await db.collection(collection).find({}, { session }).toArray()
  for (const doc of docs) {
    const result = rewrite(doc[field])
    if (!result.changed) continue
    await db.collection(collection).updateOne({ _id: doc._id }, { $set: { [field]: result.layout ?? result.navItems } }, { session })
  }
}

export async function up({ payload, session }: MigrateUpArgs): Promise<void> {
  const db = nativeDb(payload)

  await renameCollection({ db, from: PREVIOUS_COLLECTION, to: NEXT_COLLECTION })
  await renameCollection({ db, from: PREVIOUS_VERSIONS, to: NEXT_VERSIONS })
  await renamePreferences({
    db,
    from: PREVIOUS_PREFERENCE_KEY,
    session,
    to: NEXT_PREFERENCE_KEY,
  })
  await db
    .collection('payload-locked-documents')
    .updateMany(
      { 'document.relationTo': PREVIOUS_COLLECTION },
      { $set: { 'document.relationTo': NEXT_COLLECTION } },
      { session },
    )

  if (await collectionExists(db, NEXT_COLLECTION)) {
    await db
      .collection(NEXT_COLLECTION)
      .updateMany({ type: { $exists: false } }, { $set: { type: 'plugin' } }, { session })
    await db.collection(NEXT_COLLECTION).createIndex(
      { fullName: 1 },
      {
        name: 'uniq_fullName',
        partialFilterExpression: { fullName: { $type: 'string' } },
        session,
        unique: true,
      },
    )
  }
  if (await collectionExists(db, NEXT_VERSIONS)) {
    await db
      .collection(NEXT_VERSIONS)
      .updateMany({ 'version.type': { $exists: false } }, { $set: { 'version.type': 'plugin' } }, { session })
  }

  await dropCollectionIfExists({ db, name: 'builds' })
  await dropCollectionIfExists({ db, name: '_builds_versions' })
  await dropPreferences({ db, prefix: 'collection-builds', session })
  await db.collection('payload-locked-documents').deleteMany({ 'document.relationTo': 'builds' }, { session })

  const headerCollections = ['header', 'globals']
  for (const collection of headerCollections) {
    if (!(await collectionExists(db, collection))) continue
    const headers = await db
      .collection(collection)
      .find(collection === 'globals' ? { globalType: 'header' } : {}, { session })
      .toArray()
    for (const header of headers) {
      const result = rewriteHeaderNav(header.navItems)
      if (!result.changed) continue
      await db
        .collection(collection)
        .updateOne({ _id: header._id }, { $set: { navItems: result.navItems } }, { session })
    }
  }

  await rewriteDocuments({
    collection: 'pages',
    db,
    field: 'layout',
    rewrite: rewritePageLayout,
    session,
  })
  if (await collectionExists(db, '_pages_versions')) {
    const versions = await db.collection('_pages_versions').find({}, { session }).toArray()
    for (const doc of versions) {
      const layout = (doc.version as { layout?: unknown } | undefined)?.layout
      const result = rewritePageLayout(layout)
      if (!result.changed) continue
      await db
        .collection('_pages_versions')
        .updateOne({ _id: doc._id }, { $set: { 'version.layout': result.layout } }, { session })
    }
  }

  for (const collection of ['contribution-repositories', 'contributions'] as const) {
    if (!(await collectionExists(db, collection))) continue
    await db
      .collection(collection)
      .updateMany({ plugin: { $exists: true } }, { $rename: { plugin: 'project' } }, { session })
  }

  if (await collectionExists(db, 'sync-runs')) {
    await db
      .collection('sync-runs')
      .updateMany({ task: 'syncPlugins' }, { $set: { task: 'syncProjects' } }, { session })
  }
  if (await collectionExists(db, 'payload-jobs')) {
    await db
      .collection('payload-jobs')
      .updateMany({ taskSlug: 'syncPlugins' }, { $set: { taskSlug: 'syncProjects' } }, { session })
  }

  payload.logger.info('renamed plugins to projects and dropped builds')
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Builds documents were deleted; restoring the previous collections is not supported.
}
