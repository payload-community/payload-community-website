import { describe, expect, it } from 'vitest'

import {
  NEXT_PREFERENCE_KEY,
  PREVIOUS_PREFERENCE_KEY,
  renamePreferenceKey,
} from '@/migrations/20261224_120000_rename_sources_to_post_sources'

describe('renamePreferenceKey', () => {
  it('rewrites the sources collection preference and nested keys', () => {
    expect(renamePreferenceKey(PREVIOUS_PREFERENCE_KEY, PREVIOUS_PREFERENCE_KEY, NEXT_PREFERENCE_KEY)).toBe(
      NEXT_PREFERENCE_KEY,
    )
    expect(
      renamePreferenceKey(`${PREVIOUS_PREFERENCE_KEY}-list`, PREVIOUS_PREFERENCE_KEY, NEXT_PREFERENCE_KEY),
    ).toBe(`${NEXT_PREFERENCE_KEY}-list`)
  })

  it('leaves unrelated preference keys unchanged', () => {
    expect(renamePreferenceKey('collection-posts', PREVIOUS_PREFERENCE_KEY, NEXT_PREFERENCE_KEY)).toBe(
      'collection-posts',
    )
    expect(renamePreferenceKey('nav', PREVIOUS_PREFERENCE_KEY, NEXT_PREFERENCE_KEY)).toBe('nav')
  })
})
