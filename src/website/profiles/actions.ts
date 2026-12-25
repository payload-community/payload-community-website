'use server'

import { redirect } from 'next/navigation'
import { ValidationError } from 'payload'

import { markdownToLexical } from '@/seed'
import { LINK_TYPES, type ProfileLinkType } from '@/users/username'

import { getPayloadClient } from '../queries'
import { getCurrentUser } from '../auth/session'

export type ProfileFormState =
  | { status: 'idle' }
  | { status: 'saved' }
  | { message: string; status: 'error' }

const isLinkType = (value: string): value is ProfileLinkType =>
  (LINK_TYPES as readonly string[]).includes(value)

export async function updateProfile(
  _previous: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const user = await getCurrentUser()
  if (!user) redirect('/sign-in?next=/account')

  const username = String(formData.get('username') ?? '')
  const bio = String(formData.get('bio') ?? '')
  const links: { type: ProfileLinkType; url: string }[] = []
  for (let index = 0; index < 10; index += 1) {
    const url = String(formData.get(`link-url-${index}`) ?? '').trim()
    if (!url) continue
    const typeValue = String(formData.get(`link-type-${index}`) ?? 'website')
    links.push({ type: isLinkType(typeValue) ? typeValue : 'other', url })
  }

  const payload = await getPayloadClient()
  try {
    await payload.update({
      collection: 'users',
      data: {
        bio: bio.trim() ? await markdownToLexical(payload, bio) : null,
        links,
        username,
      },
      id: user.id,
      overrideAccess: false,
      user,
    })
  } catch (error) {
    if (error instanceof ValidationError) {
      return {
        // Validation messages come from Payload in English.
        // eslint-disable-next-line lingui/no-unlocalized-strings
        message: error.data.errors[0]?.message || 'Could not save the profile.',
        status: 'error',
      }
    }
    payload.logger.error({ err: error, msg: 'Profile update failed', userId: user.id })
    // eslint-disable-next-line lingui/no-unlocalized-strings
    return { message: 'Could not save the profile.', status: 'error' }
  }

  return { status: 'saved' }
}
