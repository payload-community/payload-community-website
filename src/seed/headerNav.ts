import { HEADER_NAV } from './content'

const customNavLink = (label: string, url: string) => ({
  label,
  newTab: url.startsWith('http'),
  type: 'custom' as const,
  url,
})

export const headerNavItems = (items: typeof HEADER_NAV = HEADER_NAV) =>
  items.map((item) => ({
    children:
      'children' in item
        ? item.children.map((child) => ({
            link: customNavLink(child.label, child.url),
          }))
        : [],
    link: customNavLink(item.label, item.url),
  }))
