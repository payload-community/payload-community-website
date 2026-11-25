import { APIError, type Payload, type PayloadRequest } from 'payload'

import { plcTranslations } from '@/i18n'

/** Max organizations a user may belong to (including ones they own). ADR-036. */
export const MAX_ORGANIZATIONS_PER_USER = 3

export async function countMemberships(
  payload: Payload,
  userId: number | string,
  req?: PayloadRequest,
): Promise<number> {
  const { totalDocs } = await payload.find({
    collection: 'organization-members',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    req,
    select: {},
    where: { user: { equals: userId } },
  })
  return totalDocs
}

export async function assertOrganizationSlot(
  req: PayloadRequest,
  userId: number | string,
): Promise<void> {
  const count = await countMemberships(req.payload, userId, req)
  if (count < MAX_ORGANIZATIONS_PER_USER) return

  const message = plcTranslations.en.plc.organizationLimitReached.replace(
    '{{count}}',
    String(MAX_ORGANIZATIONS_PER_USER),
  )
  throw new APIError(message, 429, { count, limit: MAX_ORGANIZATIONS_PER_USER }, true)
}
