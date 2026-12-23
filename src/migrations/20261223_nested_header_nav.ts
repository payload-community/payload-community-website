import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-mongodb'

import {
  HEADER_NAV,
  PREVIOUS_FLAT_HEADER_URLS,
  PREVIOUS_FLAT_HEADER_URLS_WITH_F1,
} from '@/seed/content'
import { headerNavItems } from '@/seed/headerNav'

type NavItem = {
  children?: unknown
  link?: { type?: string | null; url?: string | null }
}

const urlSet = (urls: readonly string[]) => new Set(urls)

const PREVIOUS_DEFAULTS = [
  urlSet(PREVIOUS_FLAT_HEADER_URLS),
  urlSet(PREVIOUS_FLAT_HEADER_URLS_WITH_F1),
]

const itemUrl = (item: NavItem): string | null => {
  if (item.link?.type && item.link.type !== 'custom') return null
  return item.link?.url ?? null
}

const hasChildren = (item: NavItem): boolean => Array.isArray(item.children) && item.children.length > 0

/**
 * True when the header is still a previous seeded flat menu: the original seven URLs,
 * or those plus Contributors and Organizations, with no submenu items.
 */
export const isPreviousDefaultFlatNav = (navItems: unknown): boolean => {
  if (!Array.isArray(navItems) || navItems.length === 0) return false
  const urls: string[] = []
  for (const item of navItems as NavItem[]) {
    if (hasChildren(item)) return false
    const url = itemUrl(item)
    if (!url) return false
    urls.push(url)
  }
  if (new Set(urls).size !== urls.length) return false
  return PREVIOUS_DEFAULTS.some(
    (expected) => urls.length === expected.size && urls.every((url) => expected.has(url)),
  )
}

export const nestedHeaderNavItems = () => headerNavItems(HEADER_NAV)

/**
 * Rewrite a previous default flat header into the two-level menu.
 * Seed never updates a populated header; customized menus are left alone.
 */
export async function up({ payload }: MigrateUpArgs): Promise<void> {
  const header = await payload.findGlobal({ slug: 'header', overrideAccess: true })
  if (!isPreviousDefaultFlatNav(header?.navItems)) return

  await payload.updateGlobal({
    slug: 'header',
    context: { disableRevalidate: true, system: true },
    data: { navItems: nestedHeaderNavItems() },
    overrideAccess: true,
  })
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Leaving the nested menu in place is safer than guessing the previous editor state.
}
