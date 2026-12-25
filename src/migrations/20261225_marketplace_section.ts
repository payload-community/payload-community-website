import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-mongodb'

import {
  ABOUT_MARKDOWN,
  HEADER_NAV,
  PREVIOUS_ABOUT_MARKETPLACE_MARKER,
  PREVIOUS_HEADER_NAV,
  PREVIOUS_SECTIONS,
  SECTIONS,
} from '@/seed/content'
import { contentBlock, pageData, SEED_CONTEXT } from '@/seed'
import { headerNavItems } from '@/seed/headerNav'
import { aboutLayoutPlaintext } from '@/seed/pageCopy'

type NavLink = { type?: string | null; url?: string | null }
type NavItem = {
  children?: { link?: NavLink }[] | null
  link?: NavLink
}

type Section = { href?: string | null }
type LayoutBlock = {
  blockType?: string | null
  sections?: Section[] | null
}

const itemUrl = (item: NavItem): string | null => {
  if (item.link?.type && item.link.type !== 'custom') return null
  return item.link?.url ?? null
}

const childUrls = (item: NavItem): string[] =>
  (item.children ?? []).flatMap((child) => {
    if (child.link?.type && child.link.type !== 'custom') return []
    return child.link?.url ? [child.link.url] : []
  })

const expectedNav = (items: typeof PREVIOUS_HEADER_NAV | typeof HEADER_NAV) =>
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

/** True when the header is still the nested menu seeded before Marketplace. */
export const isPreviousDefaultNestedNav = (navItems: unknown): boolean =>
  signaturesEqual(navSignature(navItems), expectedNav(PREVIOUS_HEADER_NAV))

export const marketplaceHeaderNavItems = () => headerNavItems(HEADER_NAV)

const sectionHrefs = (sections: unknown): string[] | null => {
  if (!Array.isArray(sections) || sections.length === 0) return null
  const hrefs: string[] = []
  for (const section of sections as Section[]) {
    if (!section?.href) return null
    hrefs.push(section.href)
  }
  return hrefs
}

const hrefsEqual = (actual: string[] | null, expected: readonly { href: string }[]): boolean =>
  Boolean(
    actual &&
      actual.length === expected.length &&
      actual.every((href, index) => href === expected[index]?.href),
  )

/** True when the home sections overview is still the list seeded before Marketplace. */
export const isPreviousDefaultHomeSections = (layout: unknown): boolean => {
  if (!Array.isArray(layout)) return false
  const overview = (layout as LayoutBlock[]).find((block) => block.blockType === 'sectionsOverview')
  return hrefsEqual(sectionHrefs(overview?.sections), PREVIOUS_SECTIONS)
}

export const marketplaceHomeSections = () => SECTIONS.map((section) => ({ ...section }))

export const shouldReplaceAboutForMarketplace = (plaintext: string): boolean =>
  plaintext.includes(PREVIOUS_ABOUT_MARKETPLACE_MARKER) &&
  plaintext.includes('How projects are collected') &&
  !plaintext.includes('Marketplace')

/**
 * Seed never updates existing documents. This migration adds the Marketplace page
 * and rewrites the default header, home sections and About copy on already-seeded
 * environments. Customized headers and pages are left alone.
 */
export async function up({ payload }: MigrateUpArgs): Promise<void> {
  const summary = {
    about: 'skipped',
    header: 'skipped',
    home: 'skipped',
    page: 'exists',
  } as Record<string, string>

  const { totalDocs: marketplacePages } = await payload.count({
    collection: 'pages',
    where: { slug: { equals: 'marketplace' } },
  })
  if (marketplacePages === 0) {
    await payload.create({
      collection: 'pages',
      context: SEED_CONTEXT,
      data: await pageData(payload, 'marketplace'),
      draft: false,
      overrideAccess: true,
    })
    summary.page = 'created'
  }

  const header = await payload.findGlobal({ slug: 'header', overrideAccess: true })
  if (isPreviousDefaultNestedNav(header?.navItems)) {
    await payload.updateGlobal({
      slug: 'header',
      context: SEED_CONTEXT,
      data: { navItems: marketplaceHeaderNavItems() },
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
    if (page.slug === 'home' && isPreviousDefaultHomeSections(page.layout)) {
      const layout = (page.layout ?? []).map((block) =>
        block.blockType === 'sectionsOverview'
          ? { ...block, sections: marketplaceHomeSections() }
          : block,
      )
      await payload.update({
        collection: 'pages',
        context: SEED_CONTEXT,
        data: { layout },
        draft: false,
        id: page.id,
        overrideAccess: true,
      })
      summary.home = 'updated'
    }

    if (
      page.slug === 'about' &&
      shouldReplaceAboutForMarketplace(aboutLayoutPlaintext(page.layout))
    ) {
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

  payload.logger.info({ summary }, 'marketplace section migration finished')
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Leaving the Marketplace page and rewritten defaults in place is safer than guessing editor state.
}
