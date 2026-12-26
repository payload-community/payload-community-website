import type { MessageDescriptor } from '@lingui/core'
import { msg } from '@lingui/core/macro'

import type { ListingSection } from './params'

export const FILTER_LABELS = {
  allSources: msg({ comment: 'Filter option: posts from all sources', message: 'All sources' }),
  allTags: msg({ comment: 'Filter option: no tag filter', message: 'All tags' }),
  allTopics: msg({ comment: 'Filter option: no GitHub topic filter', message: 'All topics' }),
  allTypes: msg({ comment: 'Filter option: resources of every type', message: 'All types' }),
  newest: msg({ comment: 'Sort option: most recently added first', message: 'Newest' }),
  sort: msg({ comment: 'Label of the sort order select on listings', message: 'Sort by' }),
  source: msg({ comment: 'Filter label: the site a news post comes from', message: 'Source' }),
  stars: msg({ comment: 'Sort option: most GitHub stars first', message: 'Most stars' }),
  tag: msg({ comment: 'Filter label', message: 'Tag' }),
  topic: msg({ comment: 'Filter label: GitHub repository topic', message: 'Topic' }),
  type: msg({
    comment: 'Filter label: kind of resource or project (docs, plugin, build, …)',
    message: 'Type',
  }),
  updated: msg({
    comment: 'Sort option: most recently updated first',
    message: 'Recently updated',
  }),
}

export const LISTING_COPY: Record<
  ListingSection,
  {
    description: MessageDescriptor
    method?: MessageDescriptor
    methodLink?: MessageDescriptor
    search: MessageDescriptor
    submit: MessageDescriptor
    title: MessageDescriptor
  }
> = {
  news: {
    description: msg`Posts from the Payload blog and other sources, plus articles written by the community.`,
    search: msg({ comment: 'Search field label on the news listing', message: 'Search news' }),
    submit: msg({ comment: 'Button on the news listing', message: 'Write a post' }),
    title: msg({ comment: 'Page title: listing of news posts', message: 'News' }),
  },
  projects: {
    description: msg`Payload plugins, builds and examples found on GitHub and npm, with stars, versions and weekly downloads.`,
    method: msg`The list is collected from GitHub repositories tagged payload-plugin, payload-build or payload-example and refreshed every day. Stars, topics and last update come from GitHub; the latest version and weekly downloads come from npm. Community members can also add a project by hand.`,
    methodLink: msg({
      comment: 'Link from the projects listing to the About page section',
      message: 'How projects are collected',
    }),
    search: msg({
      comment: 'Search field label on the projects listing',
      message: 'Search projects',
    }),
    submit: msg({ comment: 'Button on the projects listing', message: 'Submit a project' }),
    title: msg({ comment: 'Page title: listing of Payload projects', message: 'Projects' }),
  },
  plugins: {
    description: msg`Payload plugins found on GitHub and npm, plus plugins added by the community. Search, filter by topic, and sort by stars or last update.`,
    method: msg`The list is collected from GitHub repositories tagged payload-plugin and refreshed every day. Stars, topics and last update come from GitHub; the latest version and weekly downloads come from npm. Community members can also add a plugin by hand.`,
    methodLink: msg({
      comment: 'Link from the plugins listing to the About page section',
      message: 'How projects are collected',
    }),
    search: msg({
      comment: 'Search field label on the plugins listing',
      message: 'Search plugins',
    }),
    submit: msg({ comment: 'Button on the plugins listing', message: 'Submit a project' }),
    title: msg({ comment: 'Page title: listing of Payload plugins', message: 'Plugins' }),
  },
  builds: {
    description: msg`Community builds of Payload CMS: forks and distributions with extra features, patches or merged changes on top of the official releases.`,
    method: msg`The list is collected from GitHub repositories tagged payload-build and refreshed every day. Stars, topics and last update come from GitHub; the latest version and weekly downloads come from npm. Community members can also add a build by hand.`,
    methodLink: msg({
      comment: 'Link from the builds listing to the About page section',
      message: 'How projects are collected',
    }),
    search: msg({
      comment: 'Search field label on the builds listing',
      message: 'Search builds',
    }),
    submit: msg({ comment: 'Button on the builds listing', message: 'Submit a project' }),
    title: msg({ comment: 'Page title: listing of Payload builds', message: 'Builds' }),
  },
  examples: {
    description: msg`Example Payload projects and starter apps that show how to build with Payload. Search, filter by topic, and sort by stars or last update.`,
    method: msg`The list is collected from GitHub repositories tagged payload-example and refreshed every day. Stars, topics and last update come from GitHub; the latest version and weekly downloads come from npm. Community members can also add an example by hand.`,
    methodLink: msg({
      comment: 'Link from the examples listing to the About page section',
      message: 'How projects are collected',
    }),
    search: msg({
      comment: 'Search field label on the examples listing',
      message: 'Search examples',
    }),
    submit: msg({ comment: 'Button on the examples listing', message: 'Submit a project' }),
    title: msg({ comment: 'Page title: listing of Payload example projects', message: 'Examples' }),
  },
  resources: {
    description: msg`Docs, courses, videos, tools and other resources for learning and building with Payload.`,
    search: msg({
      comment: 'Search field label on the resources listing',
      message: 'Search resources',
    }),
    submit: msg({ comment: 'Button on the resources listing', message: 'Submit a resource' }),
    title: msg({ comment: 'Page title: listing of learning resources', message: 'Resources' }),
  },
}
