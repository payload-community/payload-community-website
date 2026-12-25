import type { NestedKeysStripped } from '@payloadcms/translations'
import { en } from '@payloadcms/translations/languages/en'

/** Custom admin panel strings (Payload i18n). Website strings use Lingui. */
export const plcTranslations = {
  en: {
    plc: {
      invitationNotice:
        'The new user receives an email with a link to set their password (valid for 7 days). They can also sign in with GitHub or Google using the same email address.',
      oauthError: 'Sign-in with the provider failed. Please try again.',
      oauthEmailUnverified:
        'Your email address is not verified with the provider. Verify it there first, then try again.',
      orSignInWithEmail: 'Or sign in with your email and password',
      signInWithGitHub: 'Sign in with GitHub',
      signInWithGoogle: 'Sign in with Google',

      pendingLimitReached:
        'You have {{count}} submissions waiting for review. You can submit more once a moderator approves or rejects one of them, or after you delete one.',
      pendingSlotsInfo:
        'A moderator reviews new entries and changes before they are published. You can submit {{count}} more for review ({{pending}} of {{limit}} waiting).',
      pendingSlotsNotice: 'Saving submits for review ({{count}} of {{limit}} slots free)',
      pendingSlotsNoticeFull: 'Review limit reached ({{limit}} waiting)',

      moderation: 'Moderation',
      moderationQueue: 'Moderation queue',
      moderationTabPending: 'Pending',
      moderationTabRejected: 'Rejected',
      moderationTabUnpublished: 'Unpublished',
      moderationEmpty: 'Nothing here.',
      moderationColumnType: 'Type',
      moderationColumnTitle: 'Title',
      moderationColumnAuthor: 'Author',
      moderationColumnSubmitted: 'Submitted',
      moderationColumnModerated: 'Moderated',
      moderationColumnLinks: 'Review',
      moderationColumnActions: 'Actions',
      moderationEdit: 'Edit',
      moderationVersions: 'Versions',
      moderationUnknownAuthor: 'Unknown',
      moderationShowingFirst: 'Showing the first {{count}} entries.',
      moderationWaiting: 'Waiting for review',
      moderationOpenQueue: 'Open the moderation queue',

      moderationApprove: 'Approve',
      moderationReject: 'Reject',
      moderationRepublish: 'Re-publish',
      moderationUnpublish: 'Unpublish',
      moderationConfirmReject: 'Confirm rejection',
      moderationReasonLabel: 'Reason (optional, sent to the author)',
      moderationApproved: 'Entry approved and published.',
      moderationRejected: 'Entry rejected.',
      moderationRepublished: 'Entry published again.',
      moderationUnpublishedDone: 'Entry unpublished.',
      moderationActionFailed: 'The moderation action failed.',
      moderationNoActions: 'No moderation action is available for this status.',
      moderationUnsavedChanges: 'Save or discard your changes before moderating.',
      authorUnpublishHint:
        'Unpublishing removes the entry from the website. To publish it again, save it: a moderator reviews it first.',

      syncNow: 'Sync now',
      syncPostsHint: 'Posts from enabled sources sync every 6 hours.',
      syncProjectsHint: 'Projects sync from GitHub and npm daily at 03:00 UTC.',
      syncContributorsHint: 'Contributor ratings sync from GitHub daily at 04:00 UTC.',
      syncQueued: 'Sync started. It runs within a few seconds.',
      syncAlreadyQueued: 'A sync is already queued or running.',
      syncFailed: 'Could not queue the sync.',
      syncStatus: 'Sync',
      syncStatusTitle: 'Synchronization',
      syncStatusPosts: 'Posts',
      syncStatusProjects: 'Projects',
      syncStatusContributors: 'Contributors',
      syncStateIdle: 'Idle',
      syncStateQueued: 'Queued',
      syncStateRunning: 'Running',
      syncStateScheduled: 'Scheduled',
      syncNextRun: 'Next scheduled run: {{time}}',
      syncLastRun: 'Last run',
      syncNoRuns: 'No runs recorded yet.',
      syncHistory: 'History',
      syncHistoryAll: 'All tasks',
      syncColumnSource: 'Source',
      syncColumnTask: 'Task',
      syncColumnTrigger: 'Trigger',
      syncColumnStatus: 'Status',
      syncColumnStarted: 'Started',
      syncColumnFinished: 'Finished',
      syncColumnDuration: 'Duration',
      syncColumnError: 'Error',
      syncTriggerManual: 'Manual',
      syncTriggerSchedule: 'Schedule',
      syncDurationSeconds: '{{count}} s',
      syncDurationMinutes: '{{minutes}} min {{seconds}} s',
      syncDurationHours: '{{hours}} h {{minutes}} min',
      syncSources: 'Post Sources',

      organizationLimitReached:
        'You already belong to {{count}} organizations. Leave one before joining or creating another.',
    },
  },
}

export type PlcTranslations = typeof plcTranslations.en
export type PlcTranslationKeys = NestedKeysStripped<PlcTranslations>

export const i18n = {
  supportedLanguages: { en },
  translations: plcTranslations,
}
