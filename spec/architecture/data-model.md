# Data model and seeding

Part of the [architecture](README.md). Section numbers are global across the architecture files, so references such as [§6.3](moderation.md#63-transitions) stay stable.

---

## 4. Collections

All collections have `createdAt` / `updatedAt`. Admin groups: **Content** (Posts, Resources, Projects), **Media** (Media, Post Media), **Website** (Pages, Header, Footer, Redirects), **Synchronization** (Post Sources, Sync runs, Contributors, Contribution repositories, Contributions, Organizations), **Administration** (Users, Jobs).

**Unique-when-set fields** (`users.githubId`, `users.googleId`, `users.username`, `posts.url`, `post-media.originalUrl`, `projects.fullName`, `organizations.githubLogin`) — [ADR-024](../decisions/0024-unique-optional-fields-partial-indexes.md):
- The field config has `index: true` but **not** `unique: true`. Payload's `unique` on an optional field creates a *sparse* unique index (checked in `@payloadcms/db-mongodb` 3.90.2 `buildSchema`), and MongoDB sparse indexes still index explicit `null`, so two documents with a cleared value would collide.
- A Payload migration (`src/migrations/*_unique_optional_fields.ts`) creates partial unique indexes: `createIndex({ <field>: 1 }, { name: 'uniq_<field>', unique: true, partialFilterExpression: { <field>: { $type: 'string' } } })`. Missing and `null` values are excluded.
- A shared field hook `emptyToNull` (in `beforeValidate`) turns `''` and whitespace into `null`, so an empty string never reaches the index.
- Duplicates are rejected by MongoDB with E11000, which the adapter's `handleError` already maps to Payload's "Value must be unique" error on the right field — so the admin UI and REST show a normal validation error. Versions collections never get these indexes (drafts can hold any value).
- `users.email` stays a normal required `unique: true` field.

### 4.1 Shared: moderation fields (Posts, Resources, Projects)

All four collections have `versions: { drafts: { validate: false }, maxPerDoc: 25 }` (no autosave, no scheduled publish) and this group in the sidebar:

| Field | Type | Notes |
|---|---|---|
| `moderation.status` | select `pending` \| `published` \| `rejected` \| `unpublished`, required, `index: true` | Read-only in the admin UI for everyone; set only by hooks/moderation actions. |
| `moderation.rejectionReason` | textarea | Visible when status is `rejected`. Written only by the reject action. Visible to the owner. |
| `moderation.moderatedBy` | relationship → users | Set by moderation actions (and by a moderator's Publish). Read access: moderators/admins only. |
| `moderation.moderatedAt` | date | Set by moderation actions. |
| `moderation.submittedAt` | date, `index: true` | Set when the entry transitions **into** `pending`; used for "date of submission" and oldest-first sort. |
| `createdBy` | relationship → users, `index: true` | Set on create by a hook (`req.user`), read-only. Empty for imported entries. |
| `origin` | select | Set on create by a hook, read-only (values per collection). |

Plus a custom sidebar UI field `moderationActions` (Approve / Reject / Unpublish / Re-publish buttons, `src/moderation/components/ModerationActions.tsx`) visible to moderators, and to the author of a published entry with only *Unpublish*; it calls the moderation endpoint ([§8](moderation.md#8-moderation-dashboard-and-actions)) and is disabled while the form has unsaved changes.

### 4.2 `users` (auth)

`auth`: local strategy enabled, `verify: { generateEmailHTML, generateEmailSubject }` (email activation, [§10](operations.md#10-email)), `useSessions: true`, `tokenExpiration: 7 days`, `maxLoginAttempts: 5`, `lockTime: 10 min`, `forgotPassword.expiration: 1 h` with custom email ([§10](operations.md#10-email)). Strategies added by `payload-oauth2` (`github`, `google`). Payload refuses password sign-in for unverified users (`_verified: false`).

| Field | Type | Access / notes |
|---|---|---|
| `email` | email (auth built-in), unique | Set on create (registration form, admin, or OAuth); update: admin only. |
| `_verified` | built-in (auth `verify`) | `true` for OAuth users (provider-verified email) and admin-created users; self-registered users get `true` after clicking the activation link. |
| `name` | text | Self + admin can update. From provider on first sign-in; not overwritten later if edited. |
| `username` | text, unique when set ([ADR-024](../decisions/0024-unique-optional-fields-partial-indexes.md)) | Public profile handle. Self + admin can update. Empty values become `null`. Defaults to the GitHub login when that handle is free ([ADR-050](../decisions/0050-user-profile-pages.md)). |
| `bio` | rich text (Lexical) | Public profile description. Self + admin can update. |
| `links` | array of `type`, `url`, optional `label` | Public links (GitHub, GitLab, social networks, websites). Self + admin can update. |
| `avatarUrl` | text | Read-only; refreshed from provider on each OAuth sign-in. |
| `githubId` | text, index, unique when set ([ADR-024](../decisions/0024-unique-optional-fields-partial-indexes.md)) | Read-only; set by OAuth. |
| `githubLogin` | text | Read-only; refreshed on each GitHub sign-in. |
| `googleId` | text, index, unique when set ([ADR-024](../decisions/0024-unique-optional-fields-partial-indexes.md)) | Read-only; set by OAuth. |
| `roles` | select hasMany `admin`, `moderator` | Field access create/update/read-others: admin. |
| `notifications.moderation` | checkbox, default `true` | Shown only to moderators/admins. |
| `notifications.ownEntries` | checkbox, default `true` | Approved/rejected emails. |
| `invitedAt` | date, hidden | Set when the invitation job ran. |

Collection access:

| Operation | Anonymous | Regular | Moderator | Admin |
|---|---|---|---|---|
| admin panel (`access.admin`) | – | ✔ (verified) | ✔ | ✔ |
| create (REST/GraphQL) | ✔ registration only (`name`, `email`, `password`) | ✘ | ✘ | ✔ |
| create (admin panel) | – | ✘ | ✘ | ✔ |
| read | verified users, public fields only | all verified users; private fields: self | all (email field: self/admin only) | all |
| update | ✘ | self (not roles/email/provider IDs) | self | all |
| delete | ✘ | self | self | all |

- **Self-registration** ([ADR-020](../decisions/0020-email-registration-with-activation.md)): the website `/sign-up` form (server action → Local API `create` with `overrideAccess: false`, no user — the same rules as an anonymous REST `POST /api/users`). A `beforeOperation` guard on `create` for anonymous requests keeps only `name`, `email`, `password` from the body (roles, provider IDs, `_verified` are dropped; field access also blocks them). Payload sends the activation email (`auth.verify`); the user cannot sign in until verified. Rate-limited.
- **OAuth creates users** through the Local API with `req.context.oauthSignIn = true` (set in the plugin's `getUserInfo`) and `_verified: true`, `disableVerificationEmail: true`.
- **Admin-created users** are created with `_verified: true`, a random password, and an invitation email ([§10](operations.md#10-email), [ADR-002](../decisions/0002-admin-created-accounts-invitation.md)).
- **No first-user registration screen**: the `beforeOperation` guard also rejects `/api/users/first-register` (it would bypass verification); first admins come from `ADMIN_GITHUB_LOGINS` / `ADMIN_EMAILS` (OAuth, or a verified password account whose email is listed) or `pnpm seed:dev` locally ([ADR-004](../decisions/0004-first-admin-and-first-register.md)).
- **Password requirement**: the `beforeOperation` hook on create sets a random 32-byte password for admin-created users and for trusted creates (`overrideAccess` with `_verified: true`, e.g. OAuth and seeds) that pass none. The admin create view requires password inputs, so a UI field pre-fills and hides them (T1). Minimum length 10 for passwords chosen by users.
- **Populating**: relationships to users return only `name`, `avatarUrl`, `githubLogin` and `username` (`defaultPopulate`).
- **Public profiles** ([ADR-050](../decisions/0050-user-profile-pages.md)): anonymous readers can read verified users. Field access hides `email`, `roles`, provider IDs, notification settings and invitation data.
- **Deletion** (self or admin): `beforeDelete` anonymizes **all** the user's content ([ADR-011](../decisions/0011-account-deletion-anonymizes-content.md)): `createdBy` → `null` on Posts/Resources/Projects/Post Media, in every status; entries are shown as "Former member". Pending entries stay in the moderation queue; no author notifications are sent for anonymized entries. The latest version of each entry is cleared too (so the moderation queue shows no author); older versions keep the ID of the deleted user (no personal data beyond the ID).

### 4.3 `post-sources`

| Field | Type | Notes |
|---|---|---|
| `name` | text, required | Shown on post cards. |
| `type` | select `payload-rest`, required | One adapter per value. |
| `endpoint` | text (URL), required | e.g. `https://payloadcms.com/api/posts` |
| `siteUrl` | text (URL), required | e.g. `https://payloadcms.com/posts/blog` |
| `enabled` | checkbox, default `true` | |
| `lastSyncedAt` | date | read-only (admin UI) |
| `lastSyncStatus` | select `success` \| `partial` \| `failed` | read-only |
| `lastSyncError` | textarea | read-only |
| `lastSyncStats` | json | read-only; `{created, updated, skipped, failed, images}` |

Access: read anyone (no secrets; needed for source names on cards), create/update/delete admin. Hidden from non-admins in the admin nav. Admin list view has a "Run post sync now" button ([§9](operations.md#9-jobs-payload-jobs-queue)).

### 4.4 `posts`

`origin`: `imported` | `community`. Versions/drafts + moderation ([§4.1](#41-shared-moderation-fields-posts-resources-projects)). SEO plugin fields (`meta`) for community posts.

| Field | Type | Origin | Notes |
|---|---|---|---|
| `title` | text, required | both | |
| `slug` | `slugField()` (unique, index) | both | Imported: `{source slug}-{external slug}`; community: from title, editable. |
| `origin` | select | both | Hook: `imported` when `req.context.system`, otherwise `community`. |
| `date` | date, index | both | Imported: source `publishedOn`. Community: set to publish time on first approval (template `populatePublishedAt` adapted). |
| `source` | relationship → post-sources | imported | Sync-owned. |
| `author` | text | imported | Sync-owned; "Firstname Lastname, …". |
| `createdBy` | relationship → users | community | Hook. |
| `populatedAuthor` | group (`id`, `name`, `avatarUrl`), virtual via `afterRead` | community | Template pattern: lets anonymous readers see the author name without reading `users`. Added to all moderated collections by `moderatedCollection` (`src/moderation/author.ts`, memoized per request). |
| `summary` | textarea | both | Imported: plain text from Lexical `excerpt`. |
| `content` | richText (Lexical) | community | Required for community posts (`admin.condition`). |
| `image` | upload → post-media | both | |
| `url` | text (URL), index, unique when set ([ADR-024](../decisions/0024-unique-optional-fields-partial-indexes.md)) | imported | De-dup key. Empty for community posts. |
| `externalId` | text, index | imported | Source document ID. |
| `tags` | text `hasMany`, index | both | Imported: source `category.name` (e.g. "Releases", "Guides", "Blog"). |
| `meta` | SEO group | community | |

Sync-owned fields (`source`, `author`, `url`, `externalId`, and every field of an imported post) are read-only for non-admins: imported posts have `update` access admin only (moderators may still unpublish/delete via moderation actions).

### 4.5 `post-media` (upload)

| Field | Type | Notes |
|---|---|---|
| file | upload (`storage-s3`, prefix `post-media/`) | image/* only; `imageSizes` thumbnail/card/og |
| `alt` | text, required | |
| `originalUrl` | text, index, unique when set ([ADR-024](../decisions/0024-unique-optional-fields-partial-indexes.md)) | Set by post sync for de-duplication. |
| `createdBy` | relationship → users | Hook. |

Access: read anyone; create signed-in; update/delete owner, moderator, admin. Not versioned/moderated (images are only visible through a published post).

### 4.6 `media` (upload, template)

Template collection kept for pages (alt, caption). S3 prefix `media/`. Read anyone; create/update/delete moderator+admin (moderators edit the Community page).

### 4.7 `resources`

| Field | Type | Notes |
|---|---|---|
| `title` | text, required, index | |
| `slug` | `slugField()` from title, unique | Detail page `/resources/{slug}`. |
| `url` | text (URL), required, unique | |
| `description` | textarea, required | |
| `type` | select `website` `blog` `docs` `video` `course` `tool` `community` `other`, required, index | |
| `tags` | text `hasMany`, index | |
| `origin` | select `community` | Only value now; kept for symmetry and future imports. |
| moderation group + `createdBy` | [§4.1](#41-shared-moderation-fields-posts-resources-projects) | |

### 4.8 `projects` ([ADR-046](../decisions/0046-projects-collection.md))

`origin`: `imported` | `manual`. Required `type`: `plugin` | `build` | `example`. Validation: manual projects need `name`, `description`, and `repositoryUrl` **or** `npmPackage`.

| Field | Type | Writable by | Notes |
|---|---|---|---|
| `origin` | select | hook | `imported` when created by sync, else `manual`. |
| `createdBy` | rel → users | hook | Manual only; kept when sync merges. |
| `name` | text, required | user (manual) / sync (imported) | |
| `type` | select `plugin` \| `build` \| `example`, required, index, default `plugin` | user (manual) / sync (imported) | Listing filter. Imported type follows the winning GitHub topic (`payload-example` → `example`). |
| `slug` | `slugField()`, unique | hook | Detail page `/projects/{slug}`. From `fullName` (`owner-repo`) when known, else from `name`; never changed after creation (stable URLs). |
| `fullName` | text, index, unique when set ([ADR-024](../decisions/0024-unique-optional-fields-partial-indexes.md)) | sync; derived from `repositoryUrl` on save when it is a GitHub URL | `owner/repo`, lower-cased for matching. |
| `description` | textarea | user (manual) / sync (imported) | |
| `repositoryUrl` | text (URL) | user (manual) / sync (imported) | |
| `homepage` | text (URL) | user (manual) / sync (imported) | |
| `ownerAvatarUrl` | text | sync | |
| `ownerLogin` | text, index | sync | GitHub owner login, lower-case. |
| `ownerType` | select `Organization` \| `User` | sync | From GitHub `owner.type`. |
| `topics` | text `hasMany`, index | sync | Filter values. |
| `stars` | number, index | sync | Sort. |
| `forks` | number | sync | |
| `isFork` | checkbox | sync | |
| `license` | text | sync | SPDX id. |
| `archived` | checkbox | sync | |
| `githubCreatedAt` | date | sync | |
| `lastPushedAt` | date, index | sync | "Last update" sort. |
| `npmPackage` | text | user (manual) / sync (imported, from `package.json`) | |
| `npmLatestVersion` | text | sync | |
| `npmWeeklyDownloads` | number | sync | |
| `npmLastPublishedAt` | date | sync | |
| `hidden` | checkbox, index | sync (admin can override) | Imported repos no longer found by any of the three topic searches. |
| `lastSyncedAt` | date | sync | |
| moderation group | [§4.1](#41-shared-moderation-fields-posts-resources-projects) | | |

"Writable by sync" = field access `create`/`update` admin only (`syncFieldAccess`), so they show read-only in the admin panel for everyone else; sync writes with `overrideAccess: true`. Imported projects: collection `update` access admin only (moderators can still moderate/delete).

### 4.10 `pages` (template)

Kept as is minus the Form block, plus two new layout blocks: **SectionsOverview** (array of title/description/link) and **CollectionList** (select `posts` \| `projects`, optional `projectType`, `limit`, `sort` preset; server component reusing the listing cards). Seeded pages: `home`, `community`, `about`, `privacy`.

Access: read published or authenticated-editor; create/delete admin; update admin, or moderator when `slug == 'community'` (row-level `where`).

### 4.11 Jobs collection (`payload-jobs`)

Built-in; `jobsCollectionOverrides` sets admin group "Administration", hidden for non-admins; access admin only.

### 4.11a `sync-runs` ([ADR-040](../decisions/0040-immediate-sync-and-status.md))

Admin-only history of post, project and contributor syncs. Written by the task handlers (`context.system`): `task`, `trigger` (`manual` \| `schedule`), `status` (`running` \| `success` \| `partial` \| `failed`), `jobId`, `input`, `startedAt`, `finishedAt`, `durationMs`, `stats`, `error`. While a run is `running`, the handler heartbeats the Payload job every 15 seconds. Runner startup, the 30-second recovery check, and **Sync now** mark a `running` row `failed` when its job is released as orphaned. Access admin only.

### 4.12 `contributors` ([ADR-035](../decisions/0035-contribution-rating.md), [ADR-037](../decisions/0037-contributor-privacy.md))

Admin group Synchronization. Public read when `hidden != true`. Profile: `githubId` (unique), `login`, `avatarUrl`, `lastContributionAt`, `hidden` (admin), `isMember`, `user`, `organizations` (hasMany). Totals: `stats.ecosystem|core.{w1,m1,m3,y1,all}.{score,…}`.

### 4.13 `contribution-repositories`

Per-repository sync state (fingerprint `headOid` + `mergedPrCount`, `lastSyncedAt`, `lastFullSyncAt`, `excluded`). Scope `ecosystem` | `core`. Optional `organization` when the project owner is a GitHub Organization ([ADR-044](../decisions/0044-github-organization-sync.md)). Optional `project` relationship to `projects`.

### 4.14 `contributions`

Contributor × repository weekly buckets (`weeks` json) and period totals. Compound unique on `contributor` + `repository`.

### 4.15 `organizations` / `organization-members` ([ADR-036](../decisions/0036-organizations.md), [ADR-044](../decisions/0044-github-organization-sync.md))

Self-service; no moderation. Max 3 memberships per user. Owner cannot leave. `origin` `imported` \| `manual`. Imported rows are GitHub Organizations that own published project repos; they have no portal owner and `hidden` when that owner has no remaining published project. `githubLogin` unique when set; `githubOwnerType` `Organization` \| `User`. GitHub-backed rating = sum of ecosystem contribution scores on that org's project repos; community orgs without a GitHub Organization login keep the member-score rating. `contributorCount` counts GitHub contributors with an all-time score on those repos. `coreRating` sums members' core scores. Public read hides `hidden` organizations.

---

## 20. Seeding

- `pnpm seed` (production, idempotent, run by the migrate Job): creates if missing — post source "Payload blog"; pages `home`, `marketplace`, `community`, `about`, `privacy` (published); `header` nav items and `footer` links **only when the global is empty**. Never updates an existing document. Uses `context: { system: true }`. The `site_name` migration is an exception for existing content: it replaces the previous public name "Payload CMS Community Portal" with "Payload Community" in `pages` and `posts` documents and their versions ([ADR-032](../decisions/0032-site-name.md)). The `nested_header_nav` migration is the header exception: it rewrites a previous default **flat** header (the original seven URLs, or those plus Contributors and Organizations) into the two-level menu; customized headers are left alone ([ADR-038](../decisions/0038-nested-header-nav.md)). The `rename_sources_to_post_sources` migration renames the MongoDB `sources` collection to `post-sources` and updates matching admin preference keys. The `about_and_home_copy` migration rewrites the Home intro and About article when they still contain the previous seed text, and rewrites leftover Home Collection list `plugins`/`builds` values so that Local API update validates against the current schema ([ADR-045](../decisions/0045-about-and-home-catalog-copy.md)). The `plugins_to_projects` migration renames `plugins` to `projects`, backfills `type: plugin`, drops `builds`, rewrites header/pages/contributor refs, and rewrites `syncPlugins` job names. The `projects_page_copy` migration replaces leftover Plugins/Builds seed sentences on existing pages ([ADR-046](../decisions/0046-projects-collection.md)). The `marketplace_section` migration creates the Marketplace page if missing and rewrites the default header, home sections overview and About copy ([ADR-048](../decisions/0048-marketplace-section.md)). The `project_type_pages` migration adds Plugins, Builds and Examples under Projects and rewrites leftover “demo” seed copy ([ADR-049](../decisions/0049-project-example-type-and-type-pages.md)). The `payload_example_topic` migration rewrites the default About sentence that still names the GitHub topic `payload-demo`. The `user_profiles` migration adds the unique-when-set `users.username` index and fills an empty username from the GitHub login when that handle is free ([ADR-050](../decisions/0050-user-profile-pages.md)).
- `pnpm seed:dev` (local only, refuses to run when `NODE_ENV=production`): runs `seed`, then creates sample users (`admin@example.com`, `moderator@example.com`, `user@example.com`, password `plc-dev-password`), sample posts/resources/projects in each moderation status (published, pending, rejected), an imported post and project, and a generated sample image in Post Media. Idempotent (looks entries up by email, title, URL or full name).
- Test setup (`tests/helpers/testDatabase.ts`, used by `tests/e2e/global-setup.ts` and the Vitest integration tests): empties every collection of `plc_test` except `payload-migrations` (indexes stay), runs migrations and `seed`, creates the three test users and the website fixtures (`tests/helpers/websiteFixtures.ts`: published community and imported posts, resources, projects of type plugin, build and example, plus one pending resource, authored by the admin so the regular user's pending slots stay free); S3 prefix `e2e/`. Sync tests use `tests/fixtures/payload-blog-posts.json` (trimmed live blog posts), a fake GitHub client and mocked `fetch` for npm and images.
