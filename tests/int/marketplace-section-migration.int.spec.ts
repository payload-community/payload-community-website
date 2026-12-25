// @vitest-environment node
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { up } from '@/migrations/20261225_marketplace_section'
import { contentBlock, pageData, SEED_CONTEXT } from '@/seed'
import { PREVIOUS_HEADER_NAV, PREVIOUS_SECTIONS } from '@/seed/content'
import { headerNavItems } from '@/seed/headerNav'
import { aboutLayoutPlaintext } from '@/seed/pageCopy'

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

const homeSectionHrefs = (layout: unknown): string[] => {
  if (!Array.isArray(layout)) return []
  const overview = layout.find(
    (block) =>
      block &&
      typeof block === 'object' &&
      'blockType' in block &&
      block.blockType === 'sectionsOverview',
  ) as { sections?: { href?: string | null }[] } | undefined
  return (overview?.sections ?? []).flatMap((section) => (section.href ? [section.href] : []))
}

describe('marketplace section migration', () => {
  it('seeds the Marketplace page, header, home overview and About mention', async () => {
    const marketplace = await pageBySlug('marketplace')
    expect(marketplace?.title).toBe('Marketplace')
    expect(aboutLayoutPlaintext(marketplace.layout)).toContain('Payload Jobs')
    expect(aboutLayoutPlaintext(marketplace.layout)).toContain('Contributors')

    const header = await payload.findGlobal({ slug: 'header', overrideAccess: true })
    expect(header.navItems?.map((item) => item.link.url)).toEqual([
      '/',
      '/news',
      '/marketplace',
      '/projects',
      '/community',
      '/about',
    ])

    const home = await pageBySlug('home')
    expect(homeSectionHrefs(home.layout)).toContain('/marketplace')
    expect(aboutLayoutPlaintext((await pageBySlug('about')).layout)).toContain('Marketplace')
  })

  it('creates the page and rewrites previous defaults, then leaves customized content alone', async () => {
    const marketplace = await pageBySlug('marketplace')
    const home = await pageBySlug('home')
    const about = await pageBySlug('about')

    await payload.delete({
      collection: 'pages',
      context: SEED_CONTEXT,
      id: marketplace.id,
      overrideAccess: true,
    })
    await payload.updateGlobal({
      slug: 'header',
      context: SEED_CONTEXT,
      data: { navItems: headerNavItems(PREVIOUS_HEADER_NAV) },
      overrideAccess: true,
    })
    await payload.update({
      collection: 'pages',
      context: SEED_CONTEXT,
      data: {
        layout: (home.layout ?? []).map((block) =>
          block.blockType === 'sectionsOverview'
            ? { ...block, sections: PREVIOUS_SECTIONS.map((section) => ({ ...section })) }
            : block,
        ),
      },
      draft: false,
      id: home.id,
      overrideAccess: true,
    })
    await payload.update({
      collection: 'pages',
      context: SEED_CONTEXT,
      data: {
        layout: [
          await contentBlock(
            payload,
            'It gathers news, learning resources, projects, contributor rankings and organizations in one place.\n\n## How projects are collected\n\nSeeded catalog copy.',
          ),
        ],
      },
      draft: false,
      id: about.id,
      overrideAccess: true,
    })

    await up({ payload } as Parameters<typeof up>[0])

    expect((await pageBySlug('marketplace'))?.slug).toBe('marketplace')
    const header = await payload.findGlobal({ slug: 'header', overrideAccess: true })
    expect(header.navItems?.map((item) => item.link.url)).toContain('/marketplace')
    expect(homeSectionHrefs((await pageBySlug('home')).layout)).toContain('/marketplace')
    expect(aboutLayoutPlaintext((await pageBySlug('about')).layout)).toContain('Marketplace')

    await payload.updateGlobal({
      slug: 'header',
      context: SEED_CONTEXT,
      data: {
        navItems: [
          { children: [], link: { label: 'Custom', type: 'custom', url: '/custom' } },
        ],
      },
      overrideAccess: true,
    })
    await payload.update({
      collection: 'pages',
      context: SEED_CONTEXT,
      data: { layout: [await contentBlock(payload, 'A custom about article.')] },
      draft: false,
      id: about.id,
      overrideAccess: true,
    })
    await up({ payload } as Parameters<typeof up>[0])

    const customizedHeader = await payload.findGlobal({ slug: 'header', overrideAccess: true })
    expect(customizedHeader.navItems?.map((item) => item.link.url)).toEqual(['/custom'])
    expect(aboutLayoutPlaintext((await pageBySlug('about')).layout)).toContain(
      'A custom about article.',
    )
    expect(await pageData(payload, 'marketplace')).toMatchObject({
      slug: 'marketplace',
      title: 'Marketplace',
    })
  })
})
