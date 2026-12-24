// @vitest-environment node
import { describe, expect, it } from 'vitest'

import {
  isGitHubOrganization,
  sumMemberScoreRatings,
  sumRepoContributionRatings,
} from '@/contributors/ratings'

describe('organization ratings', () => {
  it('treats only GitHub Organization owners as repository-rated', () => {
    expect(isGitHubOrganization({ githubOwnerType: 'Organization' })).toBe(true)
    expect(isGitHubOrganization({ githubOwnerType: 'User' })).toBe(false)
    expect(isGitHubOrganization({ githubOwnerType: null })).toBe(false)
  })

  it('sums contribution scores on an organization repository and skips hidden people', () => {
    const { contributorCount, rating } = sumRepoContributionRatings(
      [
        {
          contributor: '1',
          totals: {
            all: { commits: 2, pullRequests: 1, reviews: 0, score: 7 },
            m1: { commits: 1, pullRequests: 0, reviews: 0, score: 1 },
            m3: { commits: 2, pullRequests: 1, reviews: 0, score: 7 },
            w1: { commits: 1, pullRequests: 0, reviews: 0, score: 1 },
            y1: { commits: 2, pullRequests: 1, reviews: 0, score: 7 },
          },
        },
        {
          contributor: '2',
          totals: {
            all: { commits: 10, pullRequests: 0, reviews: 0, score: 10 },
            m1: { commits: 0, pullRequests: 0, reviews: 0, score: 0 },
            m3: { commits: 10, pullRequests: 0, reviews: 0, score: 10 },
            w1: { commits: 0, pullRequests: 0, reviews: 0, score: 0 },
            y1: { commits: 10, pullRequests: 0, reviews: 0, score: 10 },
          },
        },
      ],
      new Set(['2']),
    )
    expect(contributorCount).toBe(1)
    expect(rating.y1).toBe(7)
    expect(rating.all).toBe(7)
  })

  it('sums members ecosystem and core scores for community organizations', () => {
    const { coreRating, rating } = sumMemberScoreRatings([
      {
        stats: {
          core: { all: { commits: 1, pullRequests: 0, reviews: 0, score: 1 } },
          ecosystem: { y1: { commits: 4, projects: 1, pullRequests: 1, reviews: 0, score: 9 } },
        },
      },
    ])
    expect(rating.y1).toBe(9)
    expect(coreRating.all).toBe(1)
  })
})
