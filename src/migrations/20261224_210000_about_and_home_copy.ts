import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-mongodb'

import { ABOUT_MARKDOWN, HOME_INTRO } from '@/seed/content'
import { contentBlock, markdownToLexical, SEED_CONTEXT } from '@/seed'
import {
  aboutLayoutPlaintext,
  lexicalPlaintext,
  shouldReplaceAboutCopy,
  shouldReplaceHomeIntro,
} from '@/seed/pageCopy'

/**
 * Seed never updates existing pages. This migration rewrites the Home intro and
 * About article on already-seeded environments when they still contain the
 * previous seed copy, so deployments receive the catalog explanation.
 */
export async function up({ payload }: MigrateUpArgs): Promise<void> {
  const { docs } = await payload.find({
    collection: 'pages',
    depth: 0,
    draft: false,
    limit: 10,
    overrideAccess: true,
    pagination: false,
    where: { slug: { in: ['home', 'about'] } },
  })

  const summary = { about: 'skipped', home: 'skipped' } as Record<string, string>

  for (const page of docs) {
    if (page.slug === 'home') {
      const plaintext = lexicalPlaintext(page.hero?.richText)
      if (!shouldReplaceHomeIntro(plaintext)) continue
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
      summary.home = 'updated'
    }

    if (page.slug === 'about') {
      const plaintext = aboutLayoutPlaintext(page.layout)
      if (!shouldReplaceAboutCopy(plaintext)) continue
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

  payload.logger.info({ summary }, 'about and home copy migration finished')
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Leaving the expanded copy in place is safer than restoring the short seed text.
}
