import { describe, expect, it } from 'vitest'

import { rewriteHeaderNav, rewritePageLayout } from '@/migrations/20261225_plugins_to_projects'
import { replaceProjectsCopy } from '@/migrations/20261225_projects_page_copy'

describe('rewriteHeaderNav', () => {
  it('renames Plugins to Projects and drops the Community Builds child', () => {
    const result = rewriteHeaderNav([
      { link: { label: 'Plugins', url: '/plugins' } },
      {
        children: [
          { link: { label: 'Contributors', url: '/contributors' } },
          { link: { label: 'Builds', url: '/builds' } },
          { link: { label: 'Resources', url: '/resources' } },
        ],
        link: { label: 'Community', url: '/community' },
      },
    ])
    expect(result.changed).toBe(true)
    expect(result.navItems).toEqual([
      { children: undefined, link: { label: 'Projects', url: '/projects' } },
      {
        children: [
          { link: { label: 'Contributors', url: '/contributors' } },
          { link: { label: 'Resources', url: '/resources' } },
        ],
        link: { label: 'Community', url: '/community' },
      },
    ])
  })

  it('leaves an already migrated menu unchanged', () => {
    const navItems = [
      { link: { label: 'Projects', url: '/projects' } },
      {
        children: [{ link: { label: 'Resources', url: '/resources' } }],
        link: { label: 'Community', url: '/community' },
      },
    ]
    expect(rewriteHeaderNav(navItems)).toEqual({ changed: false, navItems })
  })
})

describe('rewritePageLayout', () => {
  it('points collection lists and section links at Projects', () => {
    const result = rewritePageLayout([
      {
        blockType: 'collectionList',
        link: { href: '/plugins', label: 'All plugins' },
        relationTo: 'plugins',
      },
      {
        blockType: 'collectionList',
        link: { href: '/builds', label: 'All builds' },
        relationTo: 'builds',
      },
      {
        blockType: 'sectionsOverview',
        sections: [
          { href: '/plugins', title: 'Plugins' },
          { href: '/builds', title: 'Builds' },
        ],
      },
    ])
    expect(result.changed).toBe(true)
    expect(result.layout).toEqual([
      {
        blockType: 'collectionList',
        link: { href: '/projects', label: 'All plugins' },
        projectType: 'plugin',
        relationTo: 'projects',
      },
      {
        blockType: 'collectionList',
        link: { href: '/projects?type=build', label: 'All builds' },
        projectType: 'build',
        relationTo: 'projects',
      },
      {
        blockType: 'sectionsOverview',
        sections: [{ href: '/projects', title: 'Projects' }],
      },
    ])
  })
})

describe('replaceProjectsCopy', () => {
  it('rewrites previous Plugins and Builds seed copy', () => {
    const result = replaceProjectsCopy({
      hero: 'News, resources, plugins and builds for Payload',
      sections: [
        {
          description: 'Payload plugins from GitHub and npm, plus plugins added by the community.',
        },
      ],
    })
    expect(result.changed).toBe(true)
    expect(result.value).toEqual({
      hero: 'News, resources and projects for Payload',
      sections: [
        {
          description:
            'Payload plugins, builds and demos from GitHub and npm, plus projects added by the community.',
        },
      ],
    })
  })
})
