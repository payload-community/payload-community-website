import { describe, expect, it } from 'vitest'

import {
  isPreviousDefaultMarketplaceNav,
  projectTypeHeaderNavItems,
  shouldReplaceAboutForExamples,
} from '@/migrations/20261225_project_type_pages'
import { HEADER_NAV, PREVIOUS_HEADER_NAV_WITH_MARKETPLACE } from '@/seed/content'
import { headerNavItems } from '@/seed/headerNav'

describe('isPreviousDefaultMarketplaceNav', () => {
  it('accepts the nested menu seeded after Marketplace', () => {
    expect(isPreviousDefaultMarketplaceNav(headerNavItems(PREVIOUS_HEADER_NAV_WITH_MARKETPLACE))).toBe(
      true,
    )
  })

  it('rejects empty, customized, and already-migrated menus', () => {
    expect(isPreviousDefaultMarketplaceNav([])).toBe(false)
    expect(isPreviousDefaultMarketplaceNav(undefined)).toBe(false)
    expect(isPreviousDefaultMarketplaceNav(projectTypeHeaderNavItems())).toBe(false)
    expect(
      isPreviousDefaultMarketplaceNav([
        ...headerNavItems(PREVIOUS_HEADER_NAV_WITH_MARKETPLACE),
        { children: [], link: { label: 'Custom', type: 'custom', url: '/custom' } },
      ]),
    ).toBe(false)
  })
})

describe('projectTypeHeaderNavItems', () => {
  it('nests Plugins, Builds and Examples under Projects', () => {
    const items = projectTypeHeaderNavItems()
    expect(items.map((item) => item.link.url)).toEqual(HEADER_NAV.map((item) => item.url))
    const projects = items.find((item) => item.link.url === '/projects')
    expect(projects?.children.map((child) => child.link.url)).toEqual([
      '/projects/plugins',
      '/projects/builds',
      '/projects/examples',
    ])
  })
})

describe('shouldReplaceAboutForExamples', () => {
  it('replaces the previous catalog About article and leaves later edits alone', () => {
    expect(
      shouldReplaceAboutForExamples(
        'Each project is a plugin, a build or a demo.\nHow projects are collected',
      ),
    ).toBe(true)
    expect(
      shouldReplaceAboutForExamples(
        'Each project is a plugin, a build or an example.\nHow projects are collected',
      ),
    ).toBe(false)
    expect(shouldReplaceAboutForExamples('A custom about article.')).toBe(false)
  })
})
