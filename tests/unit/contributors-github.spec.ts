// @vitest-environment node
import { describe, expect, it } from 'vitest'

import {
  GQL_ACTOR_SELECTION,
  LIST_MERGED_PULL_REQUESTS_QUERY,
  SEARCH_MERGED_PULL_REQUESTS_QUERY,
} from '@/sync/contributors/github'

const withoutTypedDatabaseIds = (selection: string) =>
  selection.replace(/\.\.\. on (?:User|Bot|Organization|Mannequin) \{ databaseId \}/g, '')

describe('contributor GraphQL actor selection', () => {
  it('asks for databaseId on concrete Actor types, not on the Actor interface', () => {
    expect(GQL_ACTOR_SELECTION).toContain('... on User { databaseId }')
    expect(GQL_ACTOR_SELECTION).toContain('... on Bot { databaseId }')
    expect(GQL_ACTOR_SELECTION).toContain('... on Organization { databaseId }')
    expect(GQL_ACTOR_SELECTION).toContain('... on Mannequin { databaseId }')
    expect(withoutTypedDatabaseIds(GQL_ACTOR_SELECTION)).not.toMatch(/databaseId/)
  })

  it('uses that selection in the full and incremental merged-PR queries', () => {
    for (const query of [LIST_MERGED_PULL_REQUESTS_QUERY, SEARCH_MERGED_PULL_REQUESTS_QUERY]) {
      expect(query).toContain(`author { ${GQL_ACTOR_SELECTION} }`)
      expect(withoutTypedDatabaseIds(query)).not.toMatch(/databaseId/)
    }
  })
})
