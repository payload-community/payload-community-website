import { unstable_cache } from 'next/cache'
import { getServerSideSitemap } from 'next-sitemap'

import { getServerSideURL } from '@/utilities/getURL'
import { getPayloadClient, PUBLIC_READ } from '@/website/queries'

const getOrganizationsSitemap = unstable_cache(
  async () => {
    const payload = await getPayloadClient()
    const base = getServerSideURL()
    const { docs } = await payload.find({
      ...PUBLIC_READ,
      collection: 'organizations',
      depth: 0,
      limit: 1000,
      pagination: false,
      select: { slug: true, updatedAt: true },
    })
    return docs
      .filter((org) => Boolean(org.slug))
      .map((org) => ({
        lastmod: org.updatedAt,
        loc: `${base}/organizations/${org.slug}`,
      }))
  },
  ['organizations-sitemap'],
  { revalidate: 3600, tags: ['organizations-sitemap'] },
)

export const dynamic = 'force-dynamic'

export async function GET() {
  return getServerSideSitemap(await getOrganizationsSitemap())
}
