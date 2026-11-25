import { notFound, redirect } from 'next/navigation'

import { isModeratedCollection } from '@/moderation/config'
import { getCurrentUser } from '@/website/auth/session'

const SUBMITTABLE = new Set(['posts', 'resources', 'plugins', 'builds', 'organizations'])

type Args = { params: Promise<{ collection: string }> }

/** `/submit/{posts,resources,plugins,builds,organizations}` → the admin create view. */
export default async function SubmitPage({ params }: Args) {
  const { collection } = await params
  if (!SUBMITTABLE.has(collection)) notFound()
  if (isModeratedCollection(collection) || collection === 'organizations') {
    if (!(await getCurrentUser()))
      redirect(`/sign-in?next=${encodeURIComponent(`/submit/${collection}`)}`)
    redirect(`/admin/collections/${collection}/create`)
  }
  notFound()
}
