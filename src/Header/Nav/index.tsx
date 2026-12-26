'use client'

import { useLingui } from '@lingui/react/macro'
import { ChevronDown, Menu } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { Header as HeaderType } from '@/payload-types'
import { cn } from '@/utilities/ui'

type HeaderLink = NonNullable<HeaderType['navItems']>[number]['link']
type NavLink = { href: string; label: string; newTab: boolean }
type NavItem = NavLink & { children: NavLink[] }

const hrefFromLink = (link: HeaderLink): string | null => {
  if (link.type === 'reference' && typeof link.reference?.value === 'object') {
    return link.reference.value.slug === 'home' ? '/' : `/${link.reference.value.slug}`
  }
  return link.url ?? null
}

const toNavLink = (link: HeaderLink): NavLink | null => {
  const href = hrefFromLink(link)
  return href ? { href, label: link.label, newTab: Boolean(link.newTab) } : null
}

const toNavItems = (data: HeaderType): NavItem[] =>
  (data?.navItems ?? []).flatMap((item) => {
    const parent = toNavLink(item.link)
    if (!parent) return []
    const children = (item.children ?? []).flatMap(({ link }) => {
      const child = toNavLink(link)
      return child ? [child] : []
    })
    return [{ ...parent, children }]
  })

const isActive = (pathname: string, href: string): boolean =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)

const isCurrentPage = (pathname: string, href: string): boolean => pathname === href

const isSectionActive = (pathname: string, item: NavItem): boolean =>
  isActive(pathname, item.href) || item.children.some((child) => isActive(pathname, child.href))

const newTabProps = (link: NavLink) =>
  link.newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {}

const linkClassName = (active: boolean) =>
  cn(
    'text-sm font-medium transition-colors hover:text-foreground',
    active ? 'text-foreground' : 'text-muted-foreground',
  )

const HOVER_CLOSE_MS = 150

const NavParentItem: React.FC<{
  item: NavItem
  pathname: string
  sectionActive: boolean
}> = ({ item, pathname, sectionActive }) => {
  const { t } = useLingui()
  const [open, setOpen] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const openedByHover = useRef(false)
  const itemRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [alignOffset, setAlignOffset] = useState(0)
  const parentLabel = item.label

  const cancelClose = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
  }

  const openFromMouse = (event: React.PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    cancelClose()
    openedByHover.current = true
    setOpen(true)
  }

  const closeFromMouse = (event: React.PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    cancelClose()
    closeTimer.current = setTimeout(() => {
      openedByHover.current = false
      setOpen(false)
    }, HOVER_CLOSE_MS)
  }

  useEffect(() => () => cancelClose(), [])

  useLayoutEffect(() => {
    const group = itemRef.current
    const trigger = triggerRef.current
    if (!group || !trigger) return
    setAlignOffset(Math.round(group.getBoundingClientRect().left - trigger.getBoundingClientRect().left))
  }, [open, parentLabel])

  return (
    <div
      className="flex items-center gap-0.5"
      onPointerEnter={openFromMouse}
      onPointerLeave={closeFromMouse}
      ref={itemRef}
    >
      <Link
        aria-current={isCurrentPage(pathname, item.href) ? 'page' : undefined}
        className={linkClassName(sectionActive)}
        href={item.href}
        {...newTabProps(item)}
      >
        {parentLabel}
      </Link>
      <DropdownMenu
        modal={false}
        onOpenChange={(next) => {
          if (!next) openedByHover.current = false
          setOpen(next)
        }}
        open={open}
      >
        <DropdownMenuTrigger asChild>
          <button
            aria-label={t({
              comment:
                'Accessible name of the desktop submenu button; {parentLabel} is the parent nav item, e.g. Community',
              message: `Open ${parentLabel} menu`,
            })}
            className={cn(
              'inline-flex size-7 items-center justify-center rounded-md transition-colors hover:text-foreground focus-visible:ring-4 focus-visible:outline-1',
              sectionActive ? 'text-foreground' : 'text-muted-foreground',
            )}
            ref={triggerRef}
            type="button"
          >
            <ChevronDown aria-hidden className="size-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          alignOffset={alignOffset}
          className="w-48"
          onCloseAutoFocus={(event) => {
            if (openedByHover.current) event.preventDefault()
          }}
          onPointerEnter={openFromMouse}
          onPointerLeave={closeFromMouse}
          side="bottom"
        >
          {item.children.map((child) => (
            <DropdownMenuItem asChild key={child.href}>
              <Link
                aria-current={isActive(pathname, child.href) ? 'page' : undefined}
                href={child.href}
                {...newTabProps(child)}
              >
                {child.label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

export const HeaderNav: React.FC<{ data: HeaderType }> = ({ data }) => {
  const { t } = useLingui()
  const pathname = usePathname()
  const items = toNavItems(data)

  return (
    <>
      <nav
        aria-label={t({ comment: 'Accessible name of the main navigation', message: 'Main' })}
        className="hidden items-center gap-5 lg:flex"
      >
        {items.map((item) => {
          const sectionActive = isSectionActive(pathname, item)
          if (item.children.length === 0) {
            return (
              <Link
                aria-current={isCurrentPage(pathname, item.href) ? 'page' : undefined}
                className={linkClassName(sectionActive)}
                href={item.href}
                key={item.href}
                {...newTabProps(item)}
              >
                {item.label}
              </Link>
            )
          }

          return (
            <NavParentItem
              item={item}
              key={item.href}
              pathname={pathname}
              sectionActive={sectionActive}
            />
          )
        })}
      </nav>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={t({
              comment: 'Accessible name of the menu button shown on small screens',
              message: 'Open navigation menu',
            })}
            className="lg:hidden"
            size="icon"
            variant="ghost"
          >
            <Menu aria-hidden className="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {items.map((item) => (
            <React.Fragment key={item.href}>
              <DropdownMenuItem asChild>
                <Link
                  aria-current={isCurrentPage(pathname, item.href) ? 'page' : undefined}
                  href={item.href}
                  {...newTabProps(item)}
                >
                  {item.label}
                </Link>
              </DropdownMenuItem>
              {item.children.map((child) => (
                <DropdownMenuItem asChild key={child.href}>
                  <Link
                    aria-current={isActive(pathname, child.href) ? 'page' : undefined}
                    className="pl-6"
                    href={child.href}
                    {...newTabProps(child)}
                  >
                    {child.label}
                  </Link>
                </DropdownMenuItem>
              ))}
            </React.Fragment>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
