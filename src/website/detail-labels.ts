import { msg } from '@lingui/core/macro'

export const FACT_LABELS = {
  added: msg({
    comment: 'Detail page fact: when the entry was added to the portal',
    message: 'Added',
  }),
  forks: msg({ comment: 'Project page fact: GitHub forks', message: 'Forks' }),
  githubCreated: msg({
    comment: 'Project page fact: when the GitHub repository was created',
    message: 'Created on GitHub',
  }),
  homepage: msg({ comment: 'Detail page fact: project website link', message: 'Homepage' }),
  lastPublished: msg({
    comment: 'Project page fact: when the latest npm version was published',
    message: 'Last published',
  }),
  lastPushed: msg({
    comment: 'Project page fact: last code push on GitHub',
    message: 'Last code update',
  }),
  latestVersion: msg({
    comment: 'Project page fact: latest npm version',
    message: 'Latest version',
  }),
  license: msg({ comment: 'Project page fact: software license, e.g. MIT', message: 'License' }),
  npmPackage: msg({ comment: 'Detail page fact: npm package name', message: 'npm package' }),
  repository: msg({
    comment: 'Project page section heading: GitHub repository facts',
    message: 'Repository',
  }),
  stars: msg({ comment: 'Project page fact: GitHub stars', message: 'GitHub stars' }),
  updated: msg({
    comment: 'Detail page fact: when the entry was last changed',
    message: 'Last updated',
  }),
  weeklyDownloads: msg({
    comment: 'Project page fact: npm downloads in the last week',
    message: 'Weekly downloads',
  }),
}
