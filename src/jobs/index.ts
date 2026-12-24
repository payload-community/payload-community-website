import type { JobsConfig } from 'payload'

import { isAdmin } from '@/access'

import { isCronRequest } from './access'
import { sendEmailTask } from './sendEmail'
import { sendInvitationTask } from './sendInvitation'
import { syncContributorsTask } from './syncContributors'
import { syncProjectsTask } from './syncProjects'
import { syncPostsTask } from './syncPosts'

/** Read at call time so a later env change is not frozen by the first config import. */
export const jobsAutorunEnabled = () => process.env.JOBS_AUTORUN !== 'false'

export const jobs: JobsConfig = {
  access: {
    cancel: ({ req }) => isAdmin(req.user) || isCronRequest(req.headers),
    queue: ({ req }) => isAdmin(req.user) || isCronRequest(req.headers),
    run: ({ req }) => isAdmin(req.user) || isCronRequest(req.headers),
  },
  autoRun: () =>
    jobsAutorunEnabled() ? [{ allQueues: true, cron: '*/2 * * * * *', limit: 20 }] : [],
  jobsCollectionOverrides: ({ defaultJobsCollection }) => ({
    ...defaultJobsCollection,
    access: {
      ...defaultJobsCollection.access,
      create: ({ req }) => isAdmin(req.user),
      delete: ({ req }) => isAdmin(req.user),
      read: ({ req }) => isAdmin(req.user),
      update: ({ req }) => isAdmin(req.user),
    },
    admin: {
      ...defaultJobsCollection.admin,
      group: 'Administration',
      hidden: ({ user }) => !isAdmin(user),
    },
  }),
  shouldAutoRun: () => jobsAutorunEnabled(),
  tasks: [sendEmailTask, sendInvitationTask, syncPostsTask, syncProjectsTask, syncContributorsTask],
}
