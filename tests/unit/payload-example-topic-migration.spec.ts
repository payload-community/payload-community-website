import { describe, expect, it } from 'vitest'

import { shouldReplaceAboutForExampleTopic } from '@/migrations/20261225_payload_example_topic'

describe('shouldReplaceAboutForExampleTopic', () => {
  it('replaces the default About sentence that still names payload-demo', () => {
    expect(
      shouldReplaceAboutForExampleTopic(
        'How projects are collected\nOnce a day the portal searches GitHub for repositories tagged with the topics payload-plugin, payload-build and payload-demo.',
      ),
    ).toBe(true)
    expect(
      shouldReplaceAboutForExampleTopic(
        'How projects are collected\nOnce a day the portal searches GitHub for repositories tagged with the topics payload-plugin, payload-build and payload-example.',
      ),
    ).toBe(false)
    expect(shouldReplaceAboutForExampleTopic('A custom about article.')).toBe(false)
  })
})
