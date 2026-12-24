import { mongooseAdapter } from '@payloadcms/db-mongodb'
import path from 'path'
import { buildConfig, defaultLoggerOptions } from 'payload'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

import { Builds } from './collections/Builds'
import { ContributionRepositories } from './collections/ContributionRepositories'
import { Contributions } from './collections/Contributions'
import { Contributors } from './collections/Contributors'
import { Media } from './collections/Media'
import { OrganizationMembers } from './collections/OrganizationMembers'
import { Organizations } from './collections/Organizations'
import { Pages } from './collections/Pages'
import { Plugins } from './collections/Plugins'
import { PostMedia } from './collections/PostMedia'
import { Posts } from './collections/Posts'
import { PostSources } from './collections/PostSources'
import { Resources } from './collections/Resources'
import { SyncRuns } from './collections/SyncRuns'
import { Users } from './collections/Users'
import { emailAdapter } from './email/adapter'
import { defaultLexical } from './fields/defaultLexical'
import { Footer } from './Footer/config'
import { Header } from './Header/config'
import { i18n } from './i18n'
import { jobs } from './jobs'
import { recoverJobsOnInit } from './jobs/recover'
import { moderationEndpoint } from './moderation/endpoint'
import { syncEndpoint } from './sync/endpoint'
import { plugins } from './plugins'
import { getServerSideURL } from './utilities/getURL'
import { SITE_NAME } from './website/siteName'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    components: {
      afterNavLinks: [
        '@/moderation/components/ModerationNavLink#ModerationNavLink',
        '@/sync/components/SyncNavLink#SyncNavLink',
      ],
      beforeDashboard: ['@/moderation/components/ModerationWidget#ModerationWidget'],
      beforeLogin: ['@/components/BeforeLogin'],
      views: {
        moderation: {
          Component: '@/moderation/components/ModerationView#ModerationView',
          path: '/moderation',
        },
        sync: {
          Component: '@/sync/components/SyncStatusView#SyncStatusView',
          path: '/sync',
        },
      },
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      titleSuffix: ` | ${SITE_NAME}`,
    },
    user: Users.slug,
    livePreview: {
      breakpoints: [
        { label: 'Mobile', name: 'mobile', width: 375, height: 667 },
        { label: 'Tablet', name: 'tablet', width: 768, height: 1024 },
        { label: 'Desktop', name: 'desktop', width: 1440, height: 900 },
      ],
    },
  },
  editor: defaultLexical,
  db: mongooseAdapter({
    url: process.env.DATABASE_URI || '',
  }),
  collections: [
    Posts,
    Resources,
    Plugins,
    Builds,
    PostMedia,
    Media,
    Pages,
    PostSources,
    SyncRuns,
    Contributors,
    ContributionRepositories,
    Contributions,
    Organizations,
    OrganizationMembers,
    Users,
  ],
  cors: [getServerSideURL()].filter(Boolean),
  email: emailAdapter,
  endpoints: [moderationEndpoint, syncEndpoint],
  globals: [Header, Footer],
  i18n,
  jobs,
  onInit: async (payload) => {
    await recoverJobsOnInit(payload)
  },
  logger: {
    // Payload's defaultLoggerOptions is a pino-pretty stream (colorize, translateTime, ignore pid/hostname).
    ...(process.env.LOG_PRETTY === 'true' ? { destination: defaultLoggerOptions } : {}),
    options: { level: process.env.LOG_LEVEL || 'info' },
  },
  plugins,
  secret: process.env.PAYLOAD_SECRET,
  serverURL: getServerSideURL(),
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
})
