import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-mongodb'

import { ABOUT_MARKDOWN } from '@/seed/content'
import { contentBlock, SEED_CONTEXT } from '@/seed'
import { aboutLayoutPlaintext } from '@/seed/pageCopy'

const PREVIOUS_ABOUT_TOPIC_SENTENCE =
  'Once a day the portal searches GitHub for repositories tagged with the topics payload-plugin, payload-build and payload-demo.'

/** True when About still has the default collection sentence that names `payload-demo`. */
export const shouldReplaceAboutForExampleTopic = (plaintext: string): boolean =>
  plaintext.includes(PREVIOUS_ABOUT_TOPIC_SENTENCE) && plaintext.includes('How projects are collected')

/**
 * Seed never updates existing documents. This migration rewrites the default
 * About sentence that still names the old GitHub topic `payload-demo`.
 */
export async function up({ payload }: MigrateUpArgs): Promise<void> {
  const { docs } = await payload.find({
    collection: 'pages',
    depth: 0,
    draft: false,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: { slug: { equals: 'about' } },
  })

  const about = docs[0]
  const summary = { about: 'skipped' }
  if (about && shouldReplaceAboutForExampleTopic(aboutLayoutPlaintext(about.layout))) {
    await payload.update({
      collection: 'pages',
      context: SEED_CONTEXT,
      data: { layout: [await contentBlock(payload, ABOUT_MARKDOWN)] },
      draft: false,
      id: about.id,
      overrideAccess: true,
    })
    summary.about = 'updated'
  }

  payload.logger.info({ summary }, 'payload example topic migration finished')
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Leaving rewritten default About copy in place is safer than guessing editor state.
}
