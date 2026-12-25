import { describe, expect, it } from 'vitest'

import {
  isPreviousDefaultHomeSections,
  isPreviousDefaultNestedNav,
  marketplaceHeaderNavItems,
  marketplaceHomeSections,
  shouldReplaceAboutForMarketplace,
} from '@/migrations/20261225_marketplace_section'
import { headerNavItems } from '@/seed/headerNav'
import { PREVIOUS_HEADER_NAV, PREVIOUS_SECTIONS } from '@/seed/content'

describe('isPreviousDefaultNestedNav', () => {
  it('accepts the nested menu seeded before Marketplace', () => {
    expect(isPreviousDefaultNestedNav(headerNavItems(PREVIOUS_HEADER_NAV))).toBe(true)
  })

  it('rejects empty, customized, and already-migrated menus', () => {
    expect(isPreviousDefaultNestedNav([])).toBe(false)
    expect(isPreviousDefaultNestedNav(undefined)).toBe(false)
    expect(isPreviousDefaultNestedNav(marketplaceHeaderNavItems())).toBe(false)
    expect(
      isPreviousDefaultNestedNav([
        ...headerNavItems(PREVIOUS_HEADER_NAV),
        { children: [], link: { label: 'Custom', type: 'custom', url: '/custom' } },
      ]),
    ).toBe(false)
  })
})

describe('marketplaceHeaderNavItems', () => {
  it('places Marketplace between News and Projects with Organizations in the submenu', () => {
    const items = marketplaceHeaderNavItems()
    expect(items.map((item) => item.link.url)).toEqual([
      '/',
      '/news',
      '/marketplace',
      '/projects',
      '/community',
      '/about',
    ])
    const marketplace = items.find((item) => item.link.url === '/marketplace')
    expect(marketplace?.children.map((child) => child.link.url)).toEqual(['/organizations'])
  })
})

describe('isPreviousDefaultHomeSections', () => {
  it('accepts the home overview seeded before Marketplace', () => {
    expect(
      isPreviousDefaultHomeSections([
        {
          blockType: 'sectionsOverview',
          sections: PREVIOUS_SECTIONS.map((section) => ({ ...section })),
        },
      ]),
    ).toBe(true)
  })

  it('rejects a customized or already-migrated overview', () => {
    expect(isPreviousDefaultHomeSections([])).toBe(false)
    expect(
      isPreviousDefaultHomeSections([
        { blockType: 'sectionsOverview', sections: marketplaceHomeSections() },
      ]),
    ).toBe(false)
    expect(
      isPreviousDefaultHomeSections([
        {
          blockType: 'sectionsOverview',
          sections: [...PREVIOUS_SECTIONS, { href: '/custom', title: 'Custom' }],
        },
      ]),
    ).toBe(false)
  })
})

describe('shouldReplaceAboutForMarketplace', () => {
  it('replaces the previous catalog About article and leaves later edits alone', () => {
    expect(
      shouldReplaceAboutForMarketplace(
        'It gathers news, learning resources, projects, contributor rankings and organizations in one place.\nHow projects are collected',
      ),
    ).toBe(true)
    expect(
      shouldReplaceAboutForMarketplace(
        'It gathers news, learning resources, projects, contributor rankings, organizations and a Marketplace for finding Payload developers in one place.\nHow projects are collected',
      ),
    ).toBe(false)
    expect(shouldReplaceAboutForMarketplace('A custom about article.')).toBe(false)
  })
})
