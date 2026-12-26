import { unstable_cache } from 'next/cache'
import { getServerSideSitemap } from 'next-sitemap'

import { getServerSideURL } from '@/utilities/getURL'
import { profilePath } from '@/users/username'
import { getPayloadClient, PUBLIC_READ } from '@/website/queries'
import { SITEMAP_LIMIT } from '@/website/sitemap'

const getProfilesSitemap = unstable_cache(
  async () => {
    const payload = await getPayloadClient()
    const base = getServerSideURL()
    const [{ docs: users }, { docs: contributors }] = await Promise.all([
      payload.find({
        ...PUBLIC_READ,
        collection: 'users',
        depth: 0,
        limit: SITEMAP_LIMIT,
        pagination: false,
        select: { githubLogin: true, username: true, updatedAt: true },
      }),
      payload.find({
        ...PUBLIC_READ,
        collection: 'contributors',
        depth: 0,
        limit: SITEMAP_LIMIT,
        pagination: false,
        select: { login: true, updatedAt: true },
      }),
    ])

    const seen = new Set<string>()
    const entries: { lastmod: string; loc: string }[] = []
    const add = (path: string, lastmod: string) => {
      if (seen.has(path)) return
      seen.add(path)
      entries.push({ lastmod, loc: `${base}${path}` })
    }

    for (const user of users) {
      add(profilePath(user), user.updatedAt)
    }
    for (const contributor of contributors) {
      add(profilePath({ id: contributor.id, login: contributor.login }), contributor.updatedAt)
    }
    return entries
  },
  ['profiles-sitemap'],
  { revalidate: 3600, tags: ['profiles-sitemap'] },
)

export const dynamic = 'force-dynamic'

export async function GET() {
  return getServerSideSitemap(await getProfilesSitemap())
}
