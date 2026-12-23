import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-mongodb'

const EXTRA_NAV = [
  { label: 'Contributors', url: '/contributors' },
  { label: 'Organizations', url: '/organizations' },
] as const

/**
 * Append Contributors and Organizations to an existing header nav when they are missing.
 * Seed never updates existing globals; this migration covers already-seeded environments.
 */
export async function up({ payload }: MigrateUpArgs): Promise<void> {
  const header = await payload.findGlobal({ slug: 'header', overrideAccess: true })
  const navItems = Array.isArray(header?.navItems) ? [...header.navItems] : []
  // Empty headers are filled by the production seed after migrations.
  if (navItems.length === 0) return
  const existingUrls = new Set(
    navItems
      .map((item) => {
        const link = (item as { link?: { url?: string | null } })?.link
        return link?.url ?? null
      })
      .filter(Boolean),
  )

  let changed = false
  for (const entry of EXTRA_NAV) {
    if (existingUrls.has(entry.url)) continue
    navItems.push({
      link: {
        label: entry.label,
        type: 'custom',
        url: entry.url,
      },
    })
    changed = true
  }

  if (!changed) return
  await payload.updateGlobal({
    slug: 'header',
    context: { disableRevalidate: true, system: true },
    data: { navItems },
    overrideAccess: true,
  })
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Leaving the nav items in place is safer than guessing which ones the operator added.
}
