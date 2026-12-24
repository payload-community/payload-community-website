import { describe, expect, it } from 'vitest'

import {
  CURRENT_ABOUT_MARKER,
  CURRENT_HOME_MARKER,
  PREVIOUS_ABOUT_MARKER,
  PREVIOUS_HOME_MARKER,
  shouldReplaceAboutCopy,
  shouldReplaceHomeIntro,
} from '@/seed/pageCopy'

describe('seeded page copy migration matchers', () => {
  it('replaces the previous home intro and leaves later edits alone', () => {
    expect(shouldReplaceHomeIntro(`Payload Community\n${PREVIOUS_HOME_MARKER}`)).toBe(true)
    expect(shouldReplaceHomeIntro(`Payload Community\n${CURRENT_HOME_MARKER}`)).toBe(false)
    expect(shouldReplaceHomeIntro('A custom homepage written by an editor.')).toBe(false)
  })

  it('replaces the previous about article and leaves later edits alone', () => {
    expect(shouldReplaceAboutCopy(PREVIOUS_ABOUT_MARKER)).toBe(true)
    expect(shouldReplaceAboutCopy(`${PREVIOUS_ABOUT_MARKER}\n${CURRENT_ABOUT_MARKER}`)).toBe(false)
    expect(shouldReplaceAboutCopy('A custom about article.')).toBe(false)
  })
})
