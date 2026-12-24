import { getServerSideSitemap } from 'next-sitemap'

import { entrySitemap } from '@/website/sitemap'

const getSitemap = entrySitemap('projects', (slug) => `/projects/${slug}`, 'projects-sitemap')

export const dynamic = 'force-dynamic'

export async function GET() {
  return getServerSideSitemap(await getSitemap())
}
