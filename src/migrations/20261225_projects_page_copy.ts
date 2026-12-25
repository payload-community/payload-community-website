import type { MigrateDownArgs, MigrateUpArgs, MongooseAdapter } from '@payloadcms/db-mongodb'

import { ABOUT_MARKDOWN, HOME_INTRO } from '@/seed/content'
import { contentBlock, markdownToLexical, SEED_CONTEXT } from '@/seed'
import { aboutLayoutPlaintext, lexicalPlaintext } from '@/seed/pageCopy'

/** Previous seed copy that still names Plugins and Builds as separate sections. */
export const PROJECTS_COPY_REPLACEMENTS: ReadonlyArray<readonly [string, string]> = [
  [
    'News, resources, plugins and builds for',
    'News, resources and projects for',
  ],
  [
    'Sign in with GitHub or Google to submit posts, resources, plugins and builds.',
    'Sign in with GitHub or Google to submit posts, resources and projects.',
  ],
  [
    'collects news, learning resources, plugins and builds for Payload in one place.',
    'collects news, learning resources and Payload projects in one place.',
  ],
  [
    'posts, resources, plugins and builds, linked to your account.',
    'posts, resources and projects, linked to your account.',
  ],
  [
    'Payload plugins from GitHub and npm, plus plugins added by the community.',
    'Payload plugins, builds and demos from GitHub and npm, plus projects added by the community.',
  ],
  [
    'People who contribute to Payload plugin repositories, ranked by activity.',
    'People who contribute to Payload project repositories, ranked by activity.',
  ],
  [
    'GitHub organizations ranked by plugin contributions, plus community groups ranked by members.',
    'GitHub organizations ranked by project contributions, plus community groups ranked by members.',
  ],
  [
    'news, resources, plugins and builds, together with a public rating of contributors and organizations.',
    'news, resources and projects, together with a public rating of contributors and organizations.',
  ],
  [
    'The official Payload website has no catalog of community plugins and no public ranking of the people who maintain them.',
    'The official Payload website has no catalog of community projects and no public ranking of the people who maintain them.',
  ],
  [
    'It gathers news, learning resources, plugins, community builds, contributor rankings and organizations in one place.',
    'It gathers news, learning resources, projects, contributor rankings and organizations in one place.',
  ],
  [
    'It does not keep a catalog of community plugins, a public rating of community contributions, or other social recognition for the people and organizations that maintain the ecosystem. Finding a plugin, seeing who is active, or crediting a company for its work currently means searching GitHub, npm and scattered community threads.',
    'It does not keep a catalog of community projects, a public rating of community contributions, or other social recognition for the people and organizations that maintain the ecosystem. Finding a project, seeing who is active, or crediting a company for its work currently means searching GitHub, npm and scattered community threads.',
  ],
  [
    'discovered on GitHub and npm, plus plugins added by hand.',
    'discovered on GitHub and npm, plus projects added by hand. Each project is a plugin, a build or a demo.',
  ],
  [
    'Contributors ranked by public GitHub activity on plugin repositories.',
    'Contributors ranked by public GitHub activity on project repositories.',
  ],
  [
    'Organizations created from GitHub organizations that publish plugins, plus community groups created here.',
    'Organizations created from GitHub organizations that publish projects, plus community groups created here.',
  ],
  ['How plugins are collected', 'How projects are collected'],
  [
    'Once a day the portal searches GitHub for repositories tagged with the topic payload-plugin.',
    'Once a day the portal searches GitHub for repositories tagged with the topics payload-plugin, payload-build and payload-demo.',
  ],
  [
    'Community members can also submit a plugin by hand, for example when a repository is missing the topic or is not hosted on GitHub.',
    'Community members can also submit a project by hand, for example when a repository is missing the topic or is not hosted on GitHub.',
  ],
  [
    'Imported plugins that lose the payload-plugin topic, or whose repository disappears, are hidden from the public list and kept in the database.',
    'Imported projects that lose those topics, or whose repository disappears, are hidden from the public list and kept in the database.',
  ],
  [
    'The listing can be searched, filtered by topic, and sorted by stars or last update.',
    'The listing can be searched, filtered by type and topic, and sorted by stars or last update.',
  ],
  [
    'public GitHub activity on the plugin repositories in the catalog: published, visible, non-fork plugins.',
    'public GitHub activity on the project repositories in the catalog: published, visible, non-fork projects.',
  ],
  [
    'The contributor sync runs daily after the plugin sync.',
    'The contributor sync runs daily after the project sync.',
  ],
  [
    'GitHub Organizations that own a published plugin repository are added automatically.',
    'GitHub Organizations that own a published project repository are added automatically.',
  ],
  ['News, resources and builds', 'News, resources and projects'],
  [
    'Resources and builds are submitted by signed-in members and published after moderation. A regular user can have at most three pending submissions at a time, counted across posts, resources, plugins and builds.',
    'Resources and projects are submitted by signed-in members and published after moderation. A regular user can have at most three pending submissions at a time, counted across posts, resources and projects.',
  ],
]

const isBsonValue = (value: object): boolean => value instanceof Date || '_bsontype' in value

export const replaceProjectsCopy = (value: unknown): { changed: boolean; value: unknown } => {
  if (typeof value === 'string') {
    let next = value
    for (const [from, to] of PROJECTS_COPY_REPLACEMENTS) {
      if (next.includes(from)) next = next.replaceAll(from, to)
    }
    return next === value ? { changed: false, value } : { changed: true, value: next }
  }
  if (Array.isArray(value)) {
    let changed = false
    const next = value.map((item) => {
      const result = replaceProjectsCopy(item)
      changed = changed || result.changed
      return result.value
    })
    return changed ? { changed: true, value: next } : { changed: false, value }
  }
  if (value && typeof value === 'object') {
    if (isBsonValue(value)) return { changed: false, value }
    let changed = false
    const next: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value)) {
      const result = replaceProjectsCopy(item)
      changed = changed || result.changed
      next[key] = result.value
    }
    return changed ? { changed: true, value: next } : { changed: false, value }
  }
  return { changed: false, value }
}

const rewriteCollection = async ({
  payload,
  session,
  versions,
}: {
  payload: MigrateUpArgs['payload']
  session: MigrateUpArgs['session']
  versions: boolean
}): Promise<number> => {
  const db = payload.db as MongooseAdapter
  const model = versions ? db.versions.pages : db.collections.pages
  if (!model) return 0
  const docs = await model.collection.find({}, { session }).toArray()
  let updated = 0
  for (const doc of docs) {
    const result = replaceProjectsCopy(doc)
    if (!result.changed) continue
    await model.collection.replaceOne({ _id: doc._id }, result.value as typeof doc, { session })
    updated += 1
  }
  return updated
}

const rewriteCatalogPages = async (payload: MigrateUpArgs['payload']): Promise<void> => {
  const { docs } = await payload.find({
    collection: 'pages',
    depth: 0,
    draft: false,
    limit: 10,
    overrideAccess: true,
    pagination: false,
    where: { slug: { in: ['home', 'about'] } },
  })

  for (const page of docs) {
    if (page.slug === 'home') {
      const plaintext = lexicalPlaintext(page.hero?.richText)
      if (!plaintext.includes('catalog of community plugins')) continue
      await payload.update({
        collection: 'pages',
        context: SEED_CONTEXT,
        data: {
          hero: {
            ...page.hero,
            richText: await markdownToLexical(payload, HOME_INTRO),
          },
        },
        draft: false,
        id: page.id,
        overrideAccess: true,
      })
    }

    if (page.slug === 'about') {
      const plaintext = aboutLayoutPlaintext(page.layout)
      if (!plaintext.includes('How plugins are collected')) continue
      await payload.update({
        collection: 'pages',
        context: SEED_CONTEXT,
        data: { layout: [await contentBlock(payload, ABOUT_MARKDOWN)] },
        draft: false,
        id: page.id,
        overrideAccess: true,
      })
    }
  }
}

export async function up({ payload, session }: MigrateUpArgs): Promise<void> {
  const pages = await rewriteCollection({ payload, session, versions: false })
  const versions = await rewriteCollection({ payload, session, versions: true })
  await rewriteCatalogPages(payload)
  payload.logger.info({ pages, versions }, 'rewrote Plugins/Builds page copy to Projects')
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Copy updates are not reversed.
}
