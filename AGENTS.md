# AGENTS.md — Payload Community

Guidance for AI agents and developers working in this repository. Read `spec/README.md` first, then `spec/BRIEF.md` (what to build), `spec/architecture/` (how it is built) and `spec/decisions/` (why) before changing anything. What is left to build is in `spec/roadmap.md`.

## Environment

- Node.js 24, **pnpm only** (corepack). Never commit `package-lock.json` or `yarn.lock`.
- The public site URL is `NEXT_PUBLIC_SERVER_URL` (no trailing slash). Use that value for links, OAuth callbacks and browser checks. Do not hardcode a hostname.
- MongoDB: connection string in `DATABASE_URI`. App database `plc`, E2E database `plc_test`.
- S3: Garage (or another S3-compatible store) from `S3_ENDPOINT`, `S3_BUCKET` and `S3_PUBLIC_URL`. Tests use a separate key prefix.
- Email: SMTP from `SMTP_*`. Local setups often use Mailpit (`SMTP_HOST` / `SMTP_PORT`; API typically `http://127.0.0.1:8025/api/v1/`).
- Playwright: run headless. If a browser is missing, run `pnpm exec playwright install chromium`.
- Helm: only `helm lint` / `helm template` unless a cluster is actually available. Never deploy.
- `.env` holds real secrets: never overwrite it or print its values. Add new variables to `.env` with empty values and document them in `.env.example`. If a required value is empty, tell the user.
- **Test login** (`/test/login`): signs the browser in as any verified user without OAuth or a password. Enabled only when `TEST_LOGIN=true` and `TEST_LOGIN_SECRET` are set. Run `pnpm test-login` (optional email and return path) and open the printed URL. Never print `TEST_LOGIN_SECRET` itself or dump `.env`. If either value is empty, ask the user to set them and restart `pnpm dev`. Details below.
- DDEV is optional and documented in [`docs/ddev.md`](docs/ddev.md). When this checkout is the DDEV web container, follow that page: do not run `ddev` commands from inside, and never edit files marked `#ddev-generated` in `.ddev/`.

## Engineering rules

1. **Minimize custom code**: use Payload's Local API, REST/GraphQL, hooks, access control, official plugins (`plugin-seo`, `plugin-redirects`, `storage-s3`, …) and template building blocks before writing your own.
2. **Prefer popular, maintained npm libraries** over custom implementations. Before adding one, check weekly downloads, last publish date and compatibility with our Payload, Next.js and React versions; record the choice in a new ADR in `spec/decisions/`.
3. **Specs in `spec/`, developer docs in `docs/`.** Do not edit `spec/BRIEF.md` or `spec/bootstrap-prompt.md`; propose changes in `spec/open-questions.md`. Keep `spec/architecture/` in sync with the code in the same commit. Follow the conventions in `spec/README.md` and `spec/decisions/README.md` (kebab-case names, `NNNN-title.md` ADRs, accepted ADRs are superseded, not rewritten).
4. **TypeScript strict mode.** After every schema change, `src/payload-types.ts` must be regenerated (and `pnpm generate:importmap` when admin components change); commit the generated results. Lint and typecheck must pass. A Stop hook runs once when the agent turn finishes: `pnpm generate:types`, `pnpm i18n:extract`, `pnpm lint` and `pnpm typecheck`, each only when related files changed. It sends a follow-up only if a command fails. Do not spend time running those commands yourself; fix whatever the hook reports.
5. **Small, focused commits** with conventional messages (`feat:`, `fix:`, `chore:`, `docs:`, `test:`), at least one per milestone step. Commit only files you changed. **GitHub pull request and merge request titles** use the same Conventional Commit format (for example `feat: add a project type filter`). Feature request branches are named `feat/*` and bugfix branches are named `fix/*`, following those Conventional Commit types (for example `feat/project-type-filter` or `fix/login-redirect`).
6. **Do not invent requirements silently.** When the brief is ambiguous, choose the least-effort reversible option, record it in `spec/decisions/`, and list it in `spec/open-questions.md`.
7. **Ideas are welcome** in `spec/ideas.md` (value, effort, risks) but are **not implemented** until approved.

## Project-specific conventions

- Versions: `payload` and all `@payloadcms/*` pinned to the same exact version (currently 3.90.2). No v4 canary packages.
- Name every GitHub pull request and merge request with a Conventional Commit title (`type: summary`, optional scope). Use the same types as commits: `feat`, `fix`, `docs`, `chore`, `test`, `ci`, `perf`, `refactor`, `build`, `style`, `revert`. Squash merges copy that title onto `develop` or `main`, and release-it builds the changelog from those commits.
- Name feature request branches `feat/<short-description>` and bugfix branches `fix/<short-description>`, following Conventional Commits. Use lowercase kebab-case after the slash.
- Every user-facing website string goes through Lingui macros. The Stop hook runs `pnpm i18n:extract` after website UI changes. Admin panel labels use Payload's `i18n` config.
- Website data access: Local API with `draft: false` and `overrideAccess: false` (no user) for public pages.
- Moderated collections (Posts, Resources, Projects) share `src/moderation/` hooks; never set `moderation.*` or `_status` directly outside moderation actions, sync jobs or seeds.
- Emails are only sent from jobs (`payload.jobs.queue`), never inline in a request.
- External payloads (GitHub, npm, source sites, OAuth providers) are validated with `zod`.
- Jobs must be idempotent and log one structured summary line.
- No secrets in client bundles; client components never read `process.env`.
- After `git clone` or a pull that changes `apm.yml` / `.apm/` / `packages/lint-typecheck-hooks/`, run `apm install` so harness skills, instructions and the lint/typecheck Stop hook are deployed. Cursor and Grok Build load that hook through Claude third-party import (on by default).

## Browser testing as a user

Use this when a manual check or an agent browser session must be signed in as a specific account. Do not reset passwords or drive GitHub/Google OAuth unless the task is specifically about those flows.

1. Confirm `TEST_LOGIN=true` and `TEST_LOGIN_SECRET` are set in `.env`. If they are empty, stop and ask the user to set them, then restart `pnpm dev`.
2. Run `pnpm test-login` to sign in as the first `ADMIN_EMAILS` address, or `pnpm test-login user@example.com /account` for another user. Open the printed URL. Do not reconstruct the URL by reading the secret from `.env`.
3. Seed accounts from `pnpm seed:dev`: `admin@example.com`, `moderator@example.com`, `user@example.com` (password `plc-dev-password` still works on `/sign-in`). `/test/login` also works for OAuth and invited users, who have no usable password.
4. The helper is off in production (`/test/login` returns 404). Playwright E2E enables it on the test server automatically.

See [`docs/getting-started.md`](docs/getting-started.md) and [§12.5](spec/architecture/auth.md#125-test-login-manual-and-agent-testing).

## Commands

Available from M1 on (scripts defined in `package.json`):

| Command | Purpose |
|---|---|
| `pnpm install` | Install dependencies |
| `pnpm dev` | Next.js + Payload dev server on port 3000 (jobs auto-run) |
| `pnpm build` / `pnpm start` | Production build / start |
| `pnpm lint` / `pnpm lint:fix` | ESLint (the Stop hook runs `pnpm lint`; do not run it as a finishing step) |
| `pnpm typecheck` | `tsc --noEmit` (the Stop hook runs this; do not run it as a finishing step) |
| `pnpm test` | Vitest unit tests + Playwright E2E |
| `pnpm test:unit` | Vitest only |
| `pnpm test:e2e` | Playwright against `plc_test` |
| `pnpm test-login` | Print a clickable `/test/login` URL (no args: first `ADMIN_EMAILS`; or `pnpm test-login user@example.com /account`) |
| `pnpm generate:types` | Regenerate `src/payload-types.ts` (the Stop hook runs this after schema changes) |
| `pnpm generate:importmap` | Regenerate the admin import map |
| `pnpm migrate` / `pnpm payload migrate:create <name>` | Apply migrations (via `src/cli`) / create one |
| `pnpm seed` | Idempotent production seed (post sources, pages, navigation) |
| `pnpm seed:dev` | Local sample data and users (never in production) |
| `pnpm worker` | Run the jobs worker (`src/cli` via `tsx`; from M6 the image runs `node cli.mjs worker`) |
| `pnpm i18n:extract` / `pnpm i18n:compile` | Lingui catalogs (`i18n:extract` runs in the Stop hook after website UI changes) |
| `pnpm payload jobs:run --queue sync` | Run queued sync jobs once |
| `pnpm release:dry` | Preview the next release-it version and changelog (no tag or publish) |
| `helm lint deploy/helm/payload-cms-community-portal` | Chart validation (from M6, once the chart exists) |

## Layout

```
spec/            README.md (index), BRIEF.md (read-only), bootstrap-prompt.md (read-only), roadmap.md, open-questions.md, ideas.md
  architecture/  README.md (stack, overview, layout), access-control, data-model, moderation, auth, sync, frontend, operations
  decisions/     README.md (index + template), NNNN-short-title.md (one ADR per file)
docs/            README.md (index), getting-started.md, ddev.md, development.md, moderation.md, sync.md; deployment.md, observability.md, runbooks/ (M6/M7)
src/
  access/        role and access helpers
  auth/          test login helper (`testLogin.ts`) and OAuth (`oauth/`)
  collections/   Users, PostSources, Posts, PostMedia, Media, Resources, Projects, Pages
  moderation/    MAX_PENDING_SUBMISSIONS, shared hooks, moderation endpoint, admin view/components
  jobs/          Payload job tasks
  sync/          post adapters (payload-rest), project sync (GitHub, npm), sync endpoint and admin buttons
  email/         react-email templates and messages
  otel/          OpenTelemetry SDK, metrics, span helpers (M6)
  seed/          production and dev seeds
  cli/           CLI entry point (migrate, seed, seed-dev, worker); bundled into cli.mjs with self-test in M6
  migrations/    Payload migrations (incl. partial unique indexes)
  app/           Next.js routes: (frontend) website, (payload) admin + API; api/health (M6)
  website/       website data access, listings, detail, profiles and auth components, consent, metadata
  lingui/        Lingui server/client wiring
  locales/       Lingui catalogs
tests/           e2e (Playwright), unit and int (Vitest), helpers, fixtures
deploy/          helm/payload-cms-community-portal, grafana dashboards (M6)
.apm/            APM instructions; `apm install` deploys them to each harness
packages/lint-typecheck-hooks/  APM Stop hook: generate:types, i18n:extract, lint, typecheck
.ddev/           DDEV config (local only, not committed); see docs/ddev.md
```

## Milestones

M0 plan → M1 scaffold → M2 auth/data model/roles → M3 moderation → M4 frontend → M5 sync jobs → M6 production readiness → M7 quality. At the end of each milestone: tests, commit, short summary. Type generation, Lingui extract, lint and typecheck run automatically via the Stop hook. See `spec/bootstrap-prompt.md` §4.

Status: M0–M5 are done and released as `0.1.0-alpha.1` (`CHANGELOG.md`). The bootstrap ended there; M6 and M7 continue from `spec/roadmap.md` in separate threads. Keep the roadmap's checkboxes and the *Planned (M6/M7)* markers in `spec/architecture/` up to date as items land. `CHANGELOG.md` after 0.1.0-alpha.1 is generated by release-it; do not add an Unreleased section or edit a released section by hand. Follow the release checklist for every tag.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
