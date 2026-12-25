// @vitest-environment node
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { up } from '@/migrations/20261224_210000_about_and_home_copy'
import { PREVIOUS_ABOUT_MARKDOWN, PREVIOUS_HOME_INTRO } from '@/seed/content'
import { contentBlock, markdownToLexical, SEED_CONTEXT } from '@/seed'
import { aboutLayoutPlaintext, lexicalPlaintext } from '@/seed/pageCopy'

import { resetTestDatabase } from '../helpers/testDatabase'

let payload: Payload

beforeAll(async () => {
  process.env.JOBS_AUTORUN = 'false'
  const [{ getPayload }, { default: config }] = await Promise.all([
    import('payload'),
    import('@/payload.config'),
  ])
  payload = await getPayload({ config })
  await resetTestDatabase(payload)
}, 60_000)

afterAll(async () => {
  await payload?.destroy()
})

const pageBySlug = async (slug: string) => {
  const { docs } = await payload.find({
    collection: 'pages',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    where: { slug: { equals: slug } },
  })
  return docs[0]
}

describe('about and home copy migration', () => {
  it('seeds the expanded home intro and about article', async () => {
    const home = await pageBySlug('home')
    const about = await pageBySlug('about')
    expect(lexicalPlaintext(home.hero?.richText)).toContain('How the catalog is built')
    expect(aboutLayoutPlaintext(about.layout)).toContain('Why this portal exists')
    expect(aboutLayoutPlaintext(about.layout)).toContain('How projects are collected')
    expect(aboutLayoutPlaintext(about.layout)).toContain('How contributions are rated')
    expect(aboutLayoutPlaintext(about.layout)).toContain('How organizations are ranked')
  })

  it('rewrites previous seed copy and leaves a customized about page alone', async () => {
    const home = await pageBySlug('home')
    const about = await pageBySlug('about')

    await payload.update({
      collection: 'pages',
      context: SEED_CONTEXT,
      data: {
        hero: {
          ...home.hero,
          richText: await markdownToLexical(payload, PREVIOUS_HOME_INTRO),
        },
      },
      draft: false,
      id: home.id,
      overrideAccess: true,
    })
    await payload.update({
      collection: 'pages',
      context: SEED_CONTEXT,
      data: { layout: [await contentBlock(payload, PREVIOUS_ABOUT_MARKDOWN)] },
      draft: false,
      id: about.id,
      overrideAccess: true,
    })

    await up({ payload } as Parameters<typeof up>[0])

    const updatedHome = await pageBySlug('home')
    const updatedAbout = await pageBySlug('about')
    expect(lexicalPlaintext(updatedHome.hero?.richText)).toContain('How the catalog is built')
    expect(aboutLayoutPlaintext(updatedAbout.layout)).toContain('Why this portal exists')

    await payload.update({
      collection: 'pages',
      context: SEED_CONTEXT,
      data: { layout: [await contentBlock(payload, 'A custom about article.')] },
      draft: false,
      id: about.id,
      overrideAccess: true,
    })
    await up({ payload } as Parameters<typeof up>[0])
    expect(aboutLayoutPlaintext((await pageBySlug('about')).layout)).toContain(
      'A custom about article.',
    )
  })
})
