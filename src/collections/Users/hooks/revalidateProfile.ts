import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { profilePath } from '@/users/username'
import { safeRevalidate } from '@/website/revalidate'

const pathsFor = (doc: {
  githubLogin?: string | null
  id: number | string
  username?: string | null
}): string[] => {
  const paths = new Set<string>([profilePath(doc), `/u/${doc.id}`])
  if (doc.username) paths.add(`/u/${doc.username}`)
  if (doc.githubLogin) paths.add(`/u/${doc.githubLogin}`)
  return [...paths]
}

export const revalidateProfile: CollectionAfterChangeHook = ({ doc, previousDoc, req }) => {
  if (req.context.disableRevalidate) return doc
  safeRevalidate(req.payload, {
    paths: [...pathsFor(doc), ...(previousDoc ? pathsFor(previousDoc) : [])],
    tags: ['profiles-sitemap'],
  })
  return doc
}

export const revalidateProfileAfterDelete: CollectionAfterDeleteHook = ({ doc, req }) => {
  if (req.context.disableRevalidate) return doc
  safeRevalidate(req.payload, {
    paths: pathsFor(doc),
    tags: ['profiles-sitemap'],
  })
  return doc
}
