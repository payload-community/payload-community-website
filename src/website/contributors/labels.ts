import { msg } from '@lingui/core/macro'

import type { PeriodParam } from '@/contributors/score'

export const PERIOD_LABELS: Record<PeriodParam, ReturnType<typeof msg>> = {
  '1w': msg({ comment: 'Contribution period filter', message: 'Last week' }),
  '1m': msg({ comment: 'Contribution period filter', message: 'Last month' }),
  '3m': msg({ comment: 'Contribution period filter', message: 'Last 3 months' }),
  '1y': msg({ comment: 'Contribution period filter', message: 'Last year' }),
  all: msg({ comment: 'Contribution period filter', message: 'All time' }),
}

export const CONTRIBUTORS_COPY = {
  commits: msg({ comment: 'Contribution stat label', message: 'Commits' }),
  coreDescription: msg`Contributions to the official Payload repository. These do not count toward the ecosystem ranking.`,
  coreTitle: msg({ comment: 'Page title', message: 'Contributions to Payload core' }),
  description: msg`People who contribute to Payload plugin repositories on GitHub, ranked by commits, merged pull requests and reviews.`,
  ecosystemTab: msg({ comment: 'Contributors page tab', message: 'Ecosystem' }),
  coreTab: msg({ comment: 'Contributors page tab', message: 'Payload core' }),
  member: msg({ comment: 'Badge for a registered portal member', message: 'Member' }),
  organization: msg({ comment: 'Filter label', message: 'Organization' }),
  allOrganizations: msg({ comment: 'Filter option', message: 'All organizations' }),
  period: msg({ comment: 'Filter label', message: 'Period' }),
  project: msg({ comment: 'Filter label: a plugin repository', message: 'Project' }),
  allProjects: msg({ comment: 'Filter option', message: 'All projects' }),
  projects: msg({ comment: 'Contribution stat label', message: 'Projects' }),
  pullRequests: msg({ comment: 'Contribution stat label', message: 'Pull requests' }),
  reviews: msg({ comment: 'Contribution stat label', message: 'Reviews' }),
  score: msg({ comment: 'Contribution score column', message: 'Score' }),
  search: msg({ comment: 'Search field on contributors', message: 'Search by GitHub login' }),
  title: msg({ comment: 'Page title: contributor ranking', message: 'Contributors' }),
}

export const ORGANIZATIONS_COPY = {
  contributors: msg({
    comment: 'Heading for GitHub contributors on an organization page',
    message: 'Contributors',
  }),
  coreScore: msg({ comment: 'Secondary org rating from core contributions', message: 'Core' }),
  create: msg({ comment: 'Button to create an organization', message: 'Create organization' }),
  description: msg`Companies and groups in the Payload community. GitHub organizations are ranked by contributions to their plugin repositories; community groups are ranked by their members.`,
  join: msg({ comment: 'Join organization button', message: 'Join' }),
  leave: msg({ comment: 'Leave organization button', message: 'Leave' }),
  limitReached: msg`You already belong to 3 organizations.`,
  members: msg({ comment: 'Member count label', message: 'Members' }),
  noContributors: msg`No contributions to this organization's plugin repositories yet.`,
  rating: msg({ comment: 'Organization rating column', message: 'Rating' }),
  search: msg({ comment: 'Search field on organizations', message: 'Search organizations' }),
  signInToJoin: msg`Sign in to join`,
  connectGitHub: msg`Connect GitHub to count your contributions`,
  title: msg({ comment: 'Page title', message: 'Organizations' }),
  viewContributors: msg`View contributors`,
}
