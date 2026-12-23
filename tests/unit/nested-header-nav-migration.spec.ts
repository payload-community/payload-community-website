import { describe, expect, it } from 'vitest'

import {
  isPreviousDefaultFlatNav,
  nestedHeaderNavItems,
} from '@/migrations/20261223_nested_header_nav'

const flatItem = (url: string, label = url) => ({
  link: { label, type: 'custom', url },
})

describe('isPreviousDefaultFlatNav', () => {
  it('accepts the original seven-item menu and the F1 nine-item menu', () => {
    const original = ['/', '/news', '/resources', '/plugins', '/builds', '/community', '/about'].map(
      (url) => flatItem(url),
    )
    const withF1 = [...original, flatItem('/contributors'), flatItem('/organizations')]

    expect(isPreviousDefaultFlatNav(original)).toBe(true)
    expect(isPreviousDefaultFlatNav(withF1)).toBe(true)
  })

  it('rejects empty, customized, nested, and reference-link menus', () => {
    expect(isPreviousDefaultFlatNav([])).toBe(false)
    expect(isPreviousDefaultFlatNav(undefined)).toBe(false)
    expect(
      isPreviousDefaultFlatNav([
        flatItem('/'),
        flatItem('/news'),
        flatItem('/resources'),
        flatItem('/plugins'),
        flatItem('/builds'),
        flatItem('/community'),
        flatItem('/about'),
        flatItem('/custom'),
      ]),
    ).toBe(false)
    expect(
      isPreviousDefaultFlatNav([
        {
          children: [flatItem('/contributors')],
          link: { label: 'Community', type: 'custom', url: '/community' },
        },
      ]),
    ).toBe(false)
    expect(
      isPreviousDefaultFlatNav([
        { link: { label: 'Home', type: 'reference', url: null } },
        flatItem('/news'),
      ]),
    ).toBe(false)
  })
})

describe('nestedHeaderNavItems', () => {
  it('nests Contributors, Builds and Resources under Community', () => {
    const items = nestedHeaderNavItems()
    expect(items.map((item) => item.link.url)).toEqual([
      '/',
      '/news',
      '/organizations',
      '/plugins',
      '/community',
      '/about',
    ])
    const community = items.find((item) => item.link.url === '/community')
    expect(community?.children.map((child) => child.link.url)).toEqual([
      '/contributors',
      '/builds',
      '/resources',
    ])
  })
})
