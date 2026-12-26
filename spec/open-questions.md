# Open questions

Open items first, then resolved ones (kept for traceability). Product questions are `Q<n>`, technical checks `T<n>`, proposed changes to read-only documents `P<n>`. Proposed changes to `spec/BRIEF.md` / `spec/bootstrap-prompt.md` are at the end.

## Open

| # | Question | Proposal |
|---|---|---|
| – | Contribution windows use "weeks that overlap the last N days" (includes the current unfinished week). Exact finished-weeks-only is a one-line change in `windowStart`. | Keep as proposed ([ADR-035](decisions/0035-contribution-rating.md)). |
| – | Repositories that leave the scan set keep their contributions (marked excluded) for long-term charts. | Keep as proposed. |
| – | Existing privacy pages are not rewritten by a migration; only the seed and a hand edit cover them. | Accept for v1 ([ADR-037](decisions/0037-contributor-privacy.md)). |
| T9 | Tags for images built from `develop` | Each commit is pushed as `sha-<full hash>` and `sha-<short hash>`. `dev` moves to the latest successful build that is still the branch tip. `APP_VERSION` is the full hash ([ADR-039](decisions/0039-develop-branch-container-images.md)). |
| T12 | Pull requests had no CI, and merge did not wait for checks | Every pull request runs lint, typecheck, tests and an image build. Require the `ci` check on `develop` and `main` ([ADR-042](decisions/0042-pull-request-ci.md)). |
| T10 | Sync now vs the next scheduled job | Pull a future, queued, or retrying job forward (`waitUntil` cleared) and start it. `alreadyQueued` only when a job is already processing ([ADR-040](decisions/0040-immediate-sync-and-status.md)). |
| – | `/test/login` UI language | English-only HTML, no Lingui: it is a developer/agent testing tool, not a public website page ([ADR-041](decisions/0041-test-login.md)). | Keep as proposed. |
| – | Auto-created GitHub organizations have no portal owner; claiming is not implemented. Moderators and admins edit name, description and website. | Keep as proposed ([ADR-044](decisions/0044-github-organization-sync.md)). |
| – | Manual organizations without a GitHub Organization login keep the member-score rating. | Keep as proposed ([ADR-044](decisions/0044-github-organization-sync.md)). |
| – | Marketplace first iteration is a CMS page; Discord channel links require server membership. | Keep as proposed ([ADR-048](decisions/0048-marketplace-section.md)). |
| – | Home sections overview and About mention Marketplace; Organizations stays on the home overview. | Keep as proposed ([ADR-048](decisions/0048-marketplace-section.md)). |
| – | Project type `demo` is renamed to `example`. GitHub sync searches `topic:payload-example`. Type pages live at `/projects/plugins`, `/projects/builds` and `/projects/examples`. | Keep as proposed ([ADR-049](decisions/0049-project-example-type-and-type-pages.md)). |
| – | Existing Builds documents are deleted rather than copied into Projects. Type `build` and `example` rows appear from GitHub sync or new submissions. | Keep as proposed ([ADR-046](decisions/0046-projects-collection.md), [ADR-049](decisions/0049-project-example-type-and-type-pages.md)). |
| – | A GitHub repo found under more than one of `payload-plugin`, `payload-build` and `payload-example` is stored once. Type priority: `plugin` > `build` > `example`. | Keep as proposed ([ADR-046](decisions/0046-projects-collection.md), [ADR-049](decisions/0049-project-example-type-and-type-pages.md)). |
| – | Old `/plugins` and `/builds` URLs are removed with no redirects. | Keep as proposed ([ADR-046](decisions/0046-projects-collection.md)). |
| – | Profile URL when username is empty | Use the GitHub login when present, otherwise the document id. `/u/{login}` stays valid after a user sets a different username ([ADR-050](decisions/0050-user-profile-pages.md)). | Keep as proposed. |
| – | Existing privacy pages are not rewritten for public profile fields; only the seed text is updated. | Accept for v1, same as contributor privacy copy. |

## Resolved (2026-12-24)

| # | Question | Resolution |
|---|---|---|
| T11 | Contributor sync GraphQL `databaseId` on `Actor` | PR and review authors are queried as `Actor`. `databaseId` is selected with inline fragments on `User`, `Bot`, `Organization` and `Mannequin`. |

## Resolved (2026-11-25)

| # | Question | Resolution |
|---|---|---|
| T7 | Container image build has no database, and file hosts differ per deployment | `generateStaticParams` returns nothing during `next build`; section sitemaps are not prerendered. Absolute uploads are resized by `/media-image` from the runtime `S3_PUBLIC_URL` and `NEXT_PUBLIC_SERVER_URL` ([ADR-033](decisions/0033-image-build-without-database.md)). |
| T8 | How releases and the container image are published | `release-it` writes `CHANGELOG.md` from Conventional Commits. A manual GitHub Actions workflow on `main` opens the GitHub release and pushes `linux/amd64` to `ghcr.io/<repository>`. npm is not published. `pnpm test` stays a local checklist item ([ADR-034](decisions/0034-release-it-and-github-image-publish.md)). |

## Resolved (2026-11-24, alpha release)

| # | Question | Resolution |
|---|---|---|
| Q26 | Sync implementation details | Accepted as proposed ([ADR-031](decisions/0031-sync-implementation-details.md)). |
| Q27 | License copyright holder | `LICENSE.md` names "Payload Community" (2026) and keeps the Website template's Payload CMS, Inc. notice for the code derived from it. |

## Resolved (2026-10-11 review)

| # | Question | Resolution |
|---|---|---|
| Q21 | Moderation controls in the admin panel | As proposed, plus: authors can unpublish their own entries; re-publishing still goes through review ([ADR-026](decisions/0026-moderation-admin-controls.md), revised). |
| Q22 | Runtime client config and consent wiring | Confirmed ([ADR-028](decisions/0028-website-chrome-runtime-config-and-consent.md)). |
| Q23 | Listing details not in the brief | Agreed: `newest` sort for resources and builds, `noindex` filtered views, 404 past the last page, "Submit …" buttons, source filter by ID. |
| Q24 | Page caching | Agreed ([ADR-029](decisions/0029-website-page-caching-and-revalidation.md)). |
| Q25 | Account page details | Agreed: one "Set or change password" link, connect via form POST, delete with a confirmation checkbox. |
| T2 | Lingui SWC plugin compatibility | Agreed: `@lingui/swc-plugin` 6.1.0 with Lingui 6.9.0 until Next.js supports a newer plugin ([ADR-027](decisions/0027-lingui-wiring.md)). |

## Resolved (2026-10-10 review)

| # | Question | Resolution |
|---|---|---|
| Q1 | OAuth accounts without a verified email | Refuse sign-in until the email is verified at the provider ([ADR-005](decisions/0005-oauth-requires-verified-email.md)). |
| Q2 | Linking providers with different emails | Same verified email links automatically; additionally users can connect providers from `/account` (idea I1 approved, [ADR-021](decisions/0021-connect-providers-while-signed-in.md)). |
| Q3 | Content of deleted users | Anonymize all content, in every status ([ADR-011](decisions/0011-account-deletion-anonymizes-content.md)). |
| Q4 | Rejected edit of a published entry | Published version stays live; author can edit again; no author "discard changes". |
| Q5 | Unpublish while an edit is pending | Latest draft becomes the hidden document; documented for moderators. |
| Q6 | Moderator drafts of new entries | Shown in the queue as `pending`, without notifications. |
| Q7 | Plugin sync freshness with a pending edit | `payload.db.updateOne` on the published document ([ADR-012](decisions/0012-sync-updates-with-pending-drafts.md)). |
| Q8 | Manual plugin merge | Keep the user's name/description/homepage; update only sync-owned fields. |
| Q9 | Moderators editing imported plugins | No; admins only. |
| Q10 | Admin role removal | No automatic revocation. |
| Q11 | Imported post tags | Source category name. |
| Q12 | Detail pages | Detail pages for Resources, Plugins and Builds ([ADR-019](decisions/0019-detail-pages.md)). |
| Q13 | Reset-password UX | Reuse Payload's admin reset/forgot views. |
| Q14 | Admins receive moderation emails | Yes, unless turned off. |
| Q15 | Privacy policy | Generated default page from the seed ([ADR-022](decisions/0022-privacy-policy-content.md)). |
| Q16 | Production email DNS | SPF/DKIM/DMARC listed in `docs/deployment.md` once the provider is chosen. |
| Q20 | Public file delivery | Garage's own web endpoint on its own public host; `S3_PUBLIC_URL` points to it; no separate CDN ([ADR-006](decisions/0006-storage-s3-garage-public-endpoint.md)). |
| Q17 | Sign-up with an already registered email | Generic "Check your inbox" answer; no email to the existing account in v1 (idea I15 kept for later). |
| Q18 | Unverified accounts cleanup | Keep them for now; no cleanup job. |
| Q19 | Bot protection on registration | No CAPTCHA in v1; rate limiting + email activation. |
| T1 | Admin create view without password fields | Checked in M2: the create view always requires a password (`requirePassword` for new docs), so the fallback is used — a UI field pre-fills and hides the inputs; the server sets a random password ([auth §12.2](architecture/auth.md#122-email-registration-and-password-sign-in)). |
| T6 | Built-in verify view | Checked in M2: works for logged-out users and redirects to the login screen with a success toast; no website page needed. |
| T3 | Unique-when-set fields | Partial unique indexes created by a migration; `''` normalized to `null` ([ADR-024](decisions/0024-unique-optional-fields-partial-indexes.md)). |
| T4 | GitHub 1,000-result search cap | No date slicing in v1; when the cap or `incomplete_results` is hit, skip hiding and warn. |
| T5 | Image size | Standalone output + bundled `cli.mjs` for migrate/seed/worker; REST rejected for migrations; optional CronJob mode for jobs ([ADR-023](decisions/0023-small-image-with-bundled-cli-scripts.md), supersedes ADR-010). |
| – | Spec layout | `spec/architecture/` split by topic, one file per ADR in `spec/decisions/`, `spec/README.md` index. |

## Proposed changes to the brief / bootstrap prompt

- **P1.** Brief, Posts: add "Imported posts without a public URL (e.g. uncategorized or future-dated) are skipped."
- **P2.** Brief, Users: state that OAuth sign-up requires a verified provider email (Q1).
- **P3.** Bootstrap prompt, Post sync: the public URL pattern is `https://payloadcms.com/posts/{category.slug}/{slug}` (verified), not `/posts/blog/{slug}` for every post.
- **P4.** Bootstrap prompt, worker and migrate Job: the image does not ship the Payload CLI; the worker runs `node cli.mjs worker` (equivalent to `payload jobs:run --cron "* * * * *" --handle-schedules --all-queues`) and the hook Job runs `node cli.mjs migrate && node cli.mjs seed` ([ADR-023](decisions/0023-small-image-with-bundled-cli-scripts.md)).
- **P5.** Brief, Moderation: mention moderation statuses are per version (an edit can be `rejected` while the published version stays live).
- **P6.** Brief, Listing pages: replace "Cards link directly to the external site. There are no detail pages for external entries." with "Resources, Plugins and Builds have detail pages with a prominent link to the external site; imported posts link to the original article." ([ADR-019](decisions/0019-detail-pages.md))
- **P7.** Brief, Authentication: replace "OAuth … is the only way to sign up" and "There is no public sign-up with email and password" with "Users can also sign up with email and password; the account is activated through an emailed link." Bootstrap prompt §5 "No public sign-up with a password" and the matching E2E test ("There is no public sign-up") change accordingly: test that registration works only after activation. ([ADR-020](decisions/0020-email-registration-with-activation.md))
- **P8.** Brief, Users: add "Signed-in users can connect and disconnect GitHub and Google on their account page." ([ADR-021](decisions/0021-connect-providers-while-signed-in.md))
- **P9.** Brief, Users and Roles: deleted users' content is anonymized in every status ([ADR-011](decisions/0011-account-deletion-anonymizes-content.md)).
- **P10.** Bootstrap prompt §3 rules 2 and 6, §4 M0, §5 and §6: replace `spec/architecture.md` with `spec/architecture/` and `spec/decisions.md` / `decisions.md` with `spec/decisions/` (one file per ADR).
- **P11.** Brief, Moderation: add "Authors can unpublish their own entries; publishing them again requires a moderator's review." and in the status note, "changeable only by Moderators and Admins" → "…, except that authors can unpublish their own entries" ([ADR-026](decisions/0026-moderation-admin-controls.md)).
- **P12.** Bootstrap prompt §4 and §6: the bootstrap ends after M5 with release 0.1.0-alpha.1 (owner decision, 2026-11-24). M6 (production readiness) and M7 (quality), and the definition-of-done items they cover (image, Helm chart, OpenTelemetry, `docs/deployment.md`, axe and Lighthouse checks), continue from [`roadmap.md`](roadmap.md).
- **P13.** Brief title and the Name bullet, and the bootstrap prompt title plus its opening product name: **Payload CMS Community Portal** → **Payload Community** ([ADR-032](decisions/0032-site-name.md)). Keep "Payload CMS" where the text means the product, and keep "portal" as a description of the site (brief intro: "A portal for the Payload community…").
- **P14.** Brief, Website Pages: add Contributors (`/contributors`, `/contributors/core`) and Organizations (`/organizations`, `/organizations/[slug]`); contribution rating and self-service organizations ([ADR-035](decisions/0035-contribution-rating.md), [ADR-036](decisions/0036-organizations.md)). Navigation is covered by P15.
- **P15.** Brief, Navigation: replace the flat main menu with the two-level menu in [ADR-038](decisions/0038-nested-header-nav.md): Home, News, Organizations, Plugins, Community (submenu: Contributors, Builds, Resources), About. Community remains a link to `/community`.
- **P16.** Brief, Sources: rename the collection heading and later references from **Sources** to **Post Sources**, so the name distinguishes these post-import sources from plugin and contributor sync. The collection slug is `post-sources`.
- **P17.** Brief: replace the Plugins and Builds collections and website sections with **Projects** (`/projects`), with required type `plugin` | `build` | `demo`. GitHub sync searches `topic:payload-plugin`, `topic:payload-build` and `topic:payload-demo`. Navigation: Home, News, Organizations, Projects, Community (Contributors, Resources), About ([ADR-046](decisions/0046-projects-collection.md)). P15’s Plugins/Builds menu is superseded by this item.
- **P18.** Brief, Website Pages and Navigation: add a **Marketplace** section (`/marketplace`) where people who need Payload work can find companies and developers, and developers can find jobs and tasks. First iteration: explanatory text and links to Discord Payload Jobs, Discord Self Promo, and Contributors. Navigation: Home, News, Marketplace (submenu: Organizations), Projects, Community (Contributors, Resources), About. Organizations keeps the slug `/organizations` ([ADR-048](decisions/0048-marketplace-section.md)). P17’s Organizations top-level item is superseded by this item.
- **P19.** Brief: rename project type `demo` to `example`. Add website pages `/projects/plugins`, `/projects/builds` and `/projects/examples` that list one type, and nest those items under Projects in the header ([ADR-049](decisions/0049-project-example-type-and-type-pages.md)). GitHub sync searches the `payload-example` topic.
