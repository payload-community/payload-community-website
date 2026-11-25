import type { CollectionAfterChangeHook } from 'payload'

import { relinkUser } from '@/contributors/links'

/** When githubId is connected or disconnected, refresh the matching contributor row. */
export const relinkContributor: CollectionAfterChangeHook = async ({
  doc,
  previousDoc,
  req,
}) => {
  const before = previousDoc?.githubId ?? null
  const after = doc.githubId ?? null
  if (before === after) return
  await relinkUser(req.payload, doc.id, req)
}
