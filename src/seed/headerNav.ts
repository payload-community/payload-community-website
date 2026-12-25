import { HEADER_NAV } from './content'

type HeaderNavChild = { label: string; url: string }
type HeaderNavItem = {
  children?: readonly HeaderNavChild[]
  label: string
  url: string
}

const customNavLink = (label: string, url: string) => ({
  label,
  newTab: url.startsWith('http'),
  type: 'custom' as const,
  url,
})

export const headerNavItems = (items: readonly HeaderNavItem[] = HEADER_NAV) =>
  items.map((item) => ({
    children: item.children
      ? item.children.map((child) => ({
          link: customNavLink(child.label, child.url),
        }))
      : [],
    link: customNavLink(item.label, item.url),
  }))
