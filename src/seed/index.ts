import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import type { Payload, RequestContext } from 'payload'

import type { Page } from '@/payload-types'

import {
  ABOUT_MARKDOWN,
  COMMUNITY_MARKDOWN,
  FOOTER_NAV,
  HOME_CTA,
  HOME_INTRO,
  MARKETPLACE_MARKDOWN,
  PAYLOAD_BLOG_SOURCE,
  PRIVACY_MARKDOWN,
  SECTIONS,
} from './content'
import { headerNavItems } from './headerNav'

export const SEED_CONTEXT: RequestContext = { disableRevalidate: true, system: true }

export type SeedSummary = Record<string, 'created' | 'exists'>

export const markdownToLexical = async (payload: Payload, markdown: string) =>
  convertMarkdownToLexical({
    editorConfig: await editorConfigFactory.default({ config: payload.config }),
    markdown,
  })

export const contentBlock = async (payload: Payload, markdown: string): Promise<Page['layout'][0]> => ({
  blockType: 'content',
  columns: [{ richText: await markdownToLexical(payload, markdown), size: 'full' }],
})

export const pageData = async (
  payload: Payload,
  slug: string,
): Promise<Omit<Page, 'createdAt' | 'id' | 'updatedAt'>> => {
  const lowImpact = async (markdown: string): Promise<Page['hero']> => ({
    richText: await markdownToLexical(payload, markdown),
    type: 'lowImpact',
  })

  switch (slug) {
    case 'home':
      return {
        _status: 'published',
        hero: { ...(await lowImpact(HOME_INTRO)), links: [{ link: { ...HOME_CTA } }] },
        layout: [
          { blockType: 'sectionsOverview', sections: SECTIONS.map((section) => ({ ...section })) },
          {
            blockType: 'collectionList',
            heading: 'Latest news',
            limit: 6,
            link: { href: '/news', label: 'All news' },
            relationTo: 'posts',
            sort: 'latest',
          },
          {
            blockType: 'collectionList',
            heading: 'Popular plugins',
            limit: 6,
            link: { href: '/projects?type=plugin', label: 'All plugins' },
            projectType: 'plugin',
            relationTo: 'projects',
            sort: 'stars',
          },
          {
            blockType: 'collectionList',
            heading: 'Featured builds',
            limit: 3,
            link: { href: '/projects?type=build', label: 'All builds' },
            projectType: 'build',
            relationTo: 'projects',
            sort: 'latest',
          },
        ],
        slug,
        title: 'Home',
      }
    case 'marketplace':
      return {
        _status: 'published',
        hero: await lowImpact('# Marketplace'),
        layout: [await contentBlock(payload, MARKETPLACE_MARKDOWN)],
        slug,
        title: 'Marketplace',
      }
    case 'community':
      return {
        _status: 'published',
        hero: await lowImpact('# Community'),
        layout: [await contentBlock(payload, COMMUNITY_MARKDOWN)],
        slug,
        title: 'Community',
      }
    case 'about':
      return {
        _status: 'published',
        hero: await lowImpact('# About'),
        layout: [await contentBlock(payload, ABOUT_MARKDOWN)],
        slug,
        title: 'About',
      }
    default:
      return {
        _status: 'published',
        hero: await lowImpact('# Privacy policy'),
        layout: [await contentBlock(payload, PRIVACY_MARKDOWN)],
        slug,
        title: 'Privacy policy',
      }
  }
}

const footerNavItems = (items: typeof FOOTER_NAV) =>
  items.map(([label, url]) => ({
    link: { label, newTab: url.startsWith('http'), type: 'custom' as const, url },
  }))

/**
 * Production seed: creates missing base content and never updates existing documents,
 * so editors' changes survive every deployment.
 */
export const seed = async (payload: Payload): Promise<SeedSummary> => {
  const summary: SeedSummary = {}
  const context = SEED_CONTEXT

  const { totalDocs: postSources } = await payload.count({
    collection: 'post-sources',
    where: { endpoint: { equals: PAYLOAD_BLOG_SOURCE.endpoint } },
  })
  if (postSources === 0) {
    await payload.create({ collection: 'post-sources', context, data: { ...PAYLOAD_BLOG_SOURCE } })
  }
  summary['source:payload-blog'] = postSources === 0 ? 'created' : 'exists'

  for (const slug of ['home', 'marketplace', 'community', 'about', 'privacy']) {
    const { totalDocs } = await payload.count({
      collection: 'pages',
      where: { slug: { equals: slug } },
    })
    if (totalDocs === 0) {
      await payload.create({ collection: 'pages', context, data: await pageData(payload, slug) })
    }
    summary[`page:${slug}`] = totalDocs === 0 ? 'created' : 'exists'
  }

  for (const slug of ['header', 'footer'] as const) {
    const global = await payload.findGlobal({ slug, depth: 0 })
    const empty = !global.navItems?.length
    if (empty) {
      if (slug === 'header') {
        await payload.updateGlobal({ slug, context, data: { navItems: headerNavItems() } })
      } else {
        await payload.updateGlobal({ slug, context, data: { navItems: footerNavItems(FOOTER_NAV) } })
      }
    }
    summary[`global:${slug}`] = empty ? 'created' : 'exists'
  }

  payload.logger.info({ summary }, 'seed finished')
  return summary
}
