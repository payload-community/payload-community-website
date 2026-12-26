# Architecture decision records

One file per decision: `NNNN-short-kebab-title.md`. Numbers are never reused; `ADR-NNN` in the text refers to these files.

## Rules

- A new decision gets the next number and starts as **Proposed**; it becomes **Accepted** after the user's review.
- Accepted ADRs are not rewritten. To change a decision, add a new ADR that **supersedes** it, and set the old one's status to `Superseded by ADR-NNN`. Small clarifications made during the review that introduced the ADR are recorded with a `Revised:` line.
- Library choices record weekly downloads, last publish date and compatibility with our Payload, Next.js and React versions ([ADR-016](0016-libraries.md)).
- Ambiguities resolved with the least-effort reversible option are also listed in [`../open-questions.md`](../open-questions.md).

## Template

```markdown
# ADR-NNN: Title

- Status: Proposed | Accepted | Superseded by ADR-NNN | Deprecated
- Proposed: YYYY-MM-DD
- Accepted: YYYY-MM-DD

## Context
What problem, which constraints, which options were considered.

## Decision
What we do.

## Consequences
What becomes easier or harder; follow-up work; risks.
```

ADR-001 to ADR-022 were written as a single log during M0 and keep their original free-form layout; new ADRs use the template.

## Index

| # | Title | Status | Date |
|---|---|---|---|
| [001](0001-oauth-plugin-payload-oauth2.md) | OAuth plugin: `payload-oauth2` | Accepted | 2026-10-10 |
| [002](0002-admin-created-accounts-invitation.md) | Users: admin-created accounts get an invitation via `forgotPassword` | Accepted | 2026-10-10 |
| [003](0003-moderation-drafts-and-status-group.md) | Moderation = Payload drafts + `moderation` group | Accepted | 2026-10-10 |
| [004](0004-first-admin-and-first-register.md) | First admin and first-register screen | Accepted | 2026-10-10 |
| [005](0005-oauth-requires-verified-email.md) | OAuth sign-up requires a verified email | Accepted | 2026-10-10 |
| [006](0006-storage-s3-garage-public-endpoint.md) | Storage: `@payloadcms/storage-s3`, files served by Garage's public web endpoint | Accepted | 2026-10-10 |
| [007](0007-jobs-worker-and-scheduling.md) | Jobs and scheduling in Kubernetes | Accepted | 2026-10-10 |
| [008](0008-submission-limit-without-locking.md) | Submission limit: hook-based, no locking | Accepted | 2026-10-10 |
| [009](0009-migrations-and-seeding-job.md) | Migrations and seeding | Accepted | 2026-10-10 |
| [010](0010-single-image-for-all-roles.md) | One image for web, worker and migrate | Superseded by 023 | 2026-10-10 |
| [011](0011-account-deletion-anonymizes-content.md) | Account deletion anonymizes all content | Accepted | 2026-10-10 |
| [012](0012-sync-updates-with-pending-drafts.md) | Sync updates on documents with a pending draft | Accepted | 2026-10-10 |
| [013](0013-next-public-env-at-runtime.md) | `NEXT_PUBLIC_*` at runtime | Accepted | 2026-10-10 |
| [014](0014-versions.md) | Versions | Accepted | 2026-10-10 |
| [015](0015-template-features-removed.md) | Template features removed | Accepted | 2026-10-10 |
| [016](0016-libraries.md) | Libraries | Accepted | 2026-10-10 |
| [017](0017-public-reads-through-access-control.md) | Public reads go through access control | Accepted | 2026-10-10 |
| [018](0018-post-sync-specifics.md) | Post sync specifics (verified against live data 2026-10-09) | Accepted | 2026-10-10 |
| [019](0019-detail-pages.md) | Detail pages for Resources, Plugins and Builds (extends the brief) | Accepted | 2026-10-10 |
| [020](0020-email-registration-with-activation.md) | Email registration with activation link (extends the brief) | Accepted | 2026-10-10 |
| [021](0021-connect-providers-while-signed-in.md) | Connect providers while signed in (approved idea I1) | Accepted | 2026-10-10 |
| [022](0022-privacy-policy-content.md) | Privacy policy content | Accepted | 2026-10-10 |
| [023](0023-small-image-with-bundled-cli-scripts.md) | Small image: Next.js standalone output plus a bundled CLI script | Accepted | 2026-10-10 |
| [024](0024-unique-optional-fields-partial-indexes.md) | Unique-when-set fields use partial unique indexes | Accepted | 2026-10-10 |
| [025](0025-react-email-package.md) | Email templates use `react-email` 6 instead of `@react-email/components` | Accepted | 2026-10-10 |
| [026](0026-moderation-admin-controls.md) | Moderation controls in the admin panel | Accepted | 2026-10-10 |
| [027](0027-lingui-wiring.md) | Lingui wiring on Next.js 16 (SWC plugin pin, compiled catalogs, lint guardrail) | Accepted | 2026-10-10 |
| [028](0028-website-chrome-runtime-config-and-consent.md) | Website header, footer, runtime client config and consent | Accepted | 2026-10-10 |
| [029](0029-website-page-caching-and-revalidation.md) | Website page caching and revalidation (ISR fallback, guarded on-demand paths) | Accepted | 2026-10-10 |
| [030](0030-runtime-sitemaps-robots-and-default-og-image.md) | Runtime sitemaps, robots.txt and default social image | Accepted | 2026-10-10 |
| [031](0031-sync-implementation-details.md) | Sync implementation details (mapping fallbacks, freshness window, retries, trigger deduplication) | Accepted | 2026-10-11 |
| [032](0032-site-name.md) | Public site name is Payload Community | Accepted | 2026-11-25 |
| [033](0033-image-build-without-database.md) | Image build without a database, and runtime image optimization | Proposed | 2026-11-25 |
| [034](0034-release-it-and-github-image-publish.md) | Releases with release-it, changelog from commits, image on GHCR | Proposed | 2026-11-25 |
| [035](0035-contribution-rating.md) | Contribution rating (score, scopes, fingerprint change detection) | Proposed | 2026-11-25 |
| [036](0036-organizations.md) | Organizations and memberships | Proposed | 2026-11-25 |
| [037](0037-contributor-privacy.md) | Public contributor data and opt-out | Proposed | 2026-11-25 |
| [038](0038-nested-header-nav.md) | Two-level website header navigation | Proposed | 2026-12-23 |
| [039](0039-develop-branch-container-images.md) | Container images for every `develop` commit | Proposed | 2026-12-23 |
| [040](0040-immediate-sync-and-status.md) | Immediate Sync now, runner poll, and sync-run history | Proposed | 2026-12-24 |
| [041](0041-test-login.md) | Test login helper for manual and agent testing | Proposed | 2026-12-24 |
| [042](0042-pull-request-ci.md) | Pull request CI, required before merge | Proposed | 2026-12-24 |
| [043](0043-ci-garage-instead-of-minio.md) | CI runs Garage instead of MinIO | Proposed | 2026-12-24 |
| [044](0044-github-organization-sync.md) | Auto-create GitHub organizations from project owners | Proposed | 2026-12-24 |
| [045](0045-about-and-home-catalog-copy.md) | About and Home pages explain the catalog | Proposed | 2026-12-24 |
| [046](0046-projects-collection.md) | Projects collection replaces Plugins and Builds | Proposed | 2026-12-24 |
| [047](0047-ci-dependency-and-browser-caches.md) | CI caches Next.js builds and Playwright browsers | Proposed | 2026-12-25 |
| [048](0048-marketplace-section.md) | Marketplace section for finding Payload developers | Proposed | 2026-12-25 |
| [049](0049-project-example-type-and-type-pages.md) | Project type Example and type listing pages | Proposed | 2026-12-25 |
| [050](0050-user-profile-pages.md) | Public profile pages for users and contributors | Proposed | 2026-12-25 |
