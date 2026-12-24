import { convertLexicalToPlaintext } from '@payloadcms/richtext-lexical/plaintext'

import {
  ABOUT_MARKDOWN,
  HOME_INTRO,
  PREVIOUS_ABOUT_MARKDOWN,
  PREVIOUS_HOME_INTRO,
} from './content'

/** Distinctive phrases used to decide whether a seeded page still has the previous copy. */
export const PREVIOUS_HOME_MARKER = 'collected and shared by the community.'
export const CURRENT_HOME_MARKER = 'How the catalog is built'
export const PREVIOUS_ABOUT_MARKER =
  'The Payload Community is a community project that collects news, learning resources, plugins and builds for Payload in one place.'
export const CURRENT_ABOUT_MARKER = 'Why this portal exists'

export const lexicalPlaintext = (data: unknown): string => {
  if (!data || typeof data !== 'object') return ''
  try {
    return convertLexicalToPlaintext({
      data: data as Parameters<typeof convertLexicalToPlaintext>[0]['data'],
    })
  } catch {
    return ''
  }
}

export const shouldReplaceHomeIntro = (plaintext: string): boolean =>
  plaintext.includes(PREVIOUS_HOME_MARKER) && !plaintext.includes(CURRENT_HOME_MARKER)

export const shouldReplaceAboutCopy = (plaintext: string): boolean =>
  plaintext.includes(PREVIOUS_ABOUT_MARKER) && !plaintext.includes(CURRENT_ABOUT_MARKER)

export const aboutLayoutPlaintext = (layout: unknown): string => {
  if (!Array.isArray(layout)) return ''
  return layout
    .flatMap((block) => {
      if (!block || typeof block !== 'object' || !('columns' in block)) return []
      const columns = (block as { columns?: unknown }).columns
      if (!Array.isArray(columns)) return []
      return columns.map((column) =>
        column && typeof column === 'object' && 'richText' in column
          ? lexicalPlaintext((column as { richText?: unknown }).richText)
          : '',
      )
    })
    .join('\n')
}

export { ABOUT_MARKDOWN, HOME_INTRO, PREVIOUS_ABOUT_MARKDOWN, PREVIOUS_HOME_INTRO }
