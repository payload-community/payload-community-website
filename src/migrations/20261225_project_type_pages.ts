import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-mongodb'

import {
  ABOUT_MARKDOWN,
  HEADER_NAV,
  PREVIOUS_HEADER_NAV_WITH_MARKETPLACE,
  SECTIONS,
} from '@/seed/content'
import { contentBlock, SEED_CONTEXT } from '@/seed'
import { headerNavItems } from '@/seed/headerNav'
import { aboutLayoutPlaintext } from '@/seed/pageCopy'

type NavLink = { type?: string | null; url?: string | null }
type NavItem = {
  children?: { link?: NavLink }[] | null
  link?: NavLink
}

type LayoutBlock = {
  blockType?: string | null
  link?: { href?: string | null; label?: string | null } | null
  projectType?: string | null
  sections?: { description?: string | null; href?: string | null }[] | null
}

const PREVIOUS_HOME_PROJECTS_DESCRIPTION =
  'Payload plugins, builds and demos from GitHub and npm, plus projects added by the community.'
const PREVIOUS_ABOUT_TYPE_SENTENCE = 'Each project is a plugin, a build or a demo.'

const itemUrl = (item: NavItem): string | null => {
  if (item.link?.type && item.link.type !== 'custom') return null
  return item.link?.url ?? null
}

const childUrls = (item: NavItem): string[] =>
  (item.children ?? []).flatMap((child) => {
    if (child.link?.type && child.link.type !== 'custom') return []
    return child.link?.url ? [child.link.url] : []
  })

const expectedNav = (items: typeof PREVIOUS_HEADER_NAV_WITH_MARKETPLACE | typeof HEADER_NAV) =>
  items.map((item) => ({
    children: 'children' in item ? item.children.map((child) => child.url) : [],
    url: item.url,
  }))

const navSignature = (navItems: unknown) => {
  if (!Array.isArray(navItems) || navItems.length === 0) return null
  const signature: { children: string[]; url: string }[] = []
  for (const item of navItems as NavItem[]) {
    const url = itemUrl(item)
    if (!url) return null
    signature.push({ children: childUrls(item), url })
  }
  return signature
}

const signaturesEqual = (
  actual: { children: string[]; url: string }[] | null,
  expected: { children: string[]; url: string }[],
): boolean =>
  Boolean(
    actual &&
      actual.length === expected.length &&
      actual.every(
        (item, index) =>
          item.url === expected[index]?.url &&
          item.children.length === expected[index]?.children.length &&
          item.children.every((url, childIndex) => url === expected[index]?.children[childIndex]),
      ),
  )

/** True when the header is still the nested menu seeded after Marketplace. */
export const isPreviousDefaultMarketplaceNav = (navItems: unknown): boolean =>
  signaturesEqual(navSignature(navItems), expectedNav(PREVIOUS_HEADER_NAV_WITH_MARKETPLACE))

export const projectTypeHeaderNavItems = () => headerNavItems(HEADER_NAV)

const rewriteHomeLayout = (layout: unknown): { changed: boolean; layout: unknown } => {
  if (!Array.isArray(layout)) return { changed: false, layout }
  let changed = false
  const next = (layout as LayoutBlock[]).map((block) => {
    if (block.blockType === 'sectionsOverview' && Array.isArray(block.sections)) {
      const sections = block.sections.map((section) => {
        if (
          section.href === '/projects' &&
          section.description === PREVIOUS_HOME_PROJECTS_DESCRIPTION
        ) {
          changed = true
          const seeded = SECTIONS.find((item) => item.href === '/projects')
          return seeded ? { ...section, description: seeded.description } : section
        }
        return section
      })
      return { ...block, sections }
    }
    if (block.blockType === 'collectionList' && block.projectType === 'plugin') {
      if (block.link?.href === '/projects?type=plugin') {
        changed = true
        return { ...block, link: { ...block.link, href: '/projects/plugins' } }
      }
    }
    if (block.blockType === 'collectionList' && block.projectType === 'build') {
      if (block.link?.href === '/projects?type=build') {
        changed = true
        return { ...block, link: { ...block.link, href: '/projects/builds' } }
      }
    }
    return block
  })
  return changed ? { changed: true, layout: next } : { changed: false, layout }
}

export const shouldReplaceAboutForExamples = (plaintext: string): boolean =>
  plaintext.includes(PREVIOUS_ABOUT_TYPE_SENTENCE) && plaintext.includes('How projects are collected')

/**
 * Seed never updates existing documents. This migration adds Projects type
 * submenu items and rewrites leftover "demo" seed copy. There is no project
 * data to migrate: the type value `demo` is unused in current databases.
 */
export async function up({ payload }: MigrateUpArgs): Promise<void> {
  const summary = {
    about: 'skipped',
    header: 'skipped',
    home: 'skipped',
  } as Record<string, string>

  const header = await payload.findGlobal({ slug: 'header', overrideAccess: true })
  if (isPreviousDefaultMarketplaceNav(header?.navItems)) {
    await payload.updateGlobal({
      slug: 'header',
      context: SEED_CONTEXT,
      data: { navItems: projectTypeHeaderNavItems() },
      overrideAccess: true,
    })
    summary.header = 'updated'
  }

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
      const rewritten = rewriteHomeLayout(page.layout)
      if (rewritten.changed) {
        await payload.update({
          collection: 'pages',
          context: SEED_CONTEXT,
          data: { layout: rewritten.layout as typeof page.layout },
          draft: false,
          id: page.id,
          overrideAccess: true,
        })
        summary.home = 'updated'
      }
    }

    if (page.slug === 'about' && shouldReplaceAboutForExamples(aboutLayoutPlaintext(page.layout))) {
      await payload.update({
        collection: 'pages',
        context: SEED_CONTEXT,
        data: { layout: [await contentBlock(payload, ABOUT_MARKDOWN)] },
        draft: false,
        id: page.id,
        overrideAccess: true,
      })
      summary.about = 'updated'
    }
  }

  payload.logger.info({ summary }, 'project type pages migration finished')
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Leaving the type pages and rewritten defaults in place is safer than guessing editor state.
}
