# Jobs, email, storage, observability and deployment

Part of the [architecture](README.md). Section numbers are global across the architecture files, so references such as [§6.3](moderation.md#63-transitions) stay stable.

---

## 9. Jobs (Payload Jobs Queue)

Queues: `default` (emails/notifications), `sync` (synchronizations).

| Task slug | Queue | Schedule | Retries | Input | What it does |
|---|---|---|---|---|---|
| `syncPosts` | sync | `0 */6 * * *` | 2 | `{ sourceId? }` | [§11.1](sync.md#111-post-sync-syncposts) |
| `syncProjects` | sync | `0 3 * * *` | 2 | `{}` | [§11.2](sync.md#112-project-sync-syncprojects) |
| `syncContributors` | sync | `0 4 * * *` | 2 | `{ full? }` | [§11.5](sync.md#115-contributor-sync-synccontributors) |
| `sendInvitation` | default | – | 3 | `{ userId }` | `payload.forgotPassword({ disableEmail: true })` → token, extend expiry to 7 days, queue `sendEmail` (invitation template). |
| `sendEmail` | default | – | 5 (exponential backoff) | `{ to, template, data }` | Render template, `payload.sendEmail`. |

- Every task handler logs a single structured summary line. Wrapping it in `withSpan('job <slug>')` is *Planned (M6)*.
- Jobs are queued from `afterChange` hooks with `payload.jobs.queue` (never inline email sending); a failed queue call is logged and never fails the save.
- Moderation notifications have no fan-out task: the shared `afterChange` hook resolves the recipients and queues one `sendEmail` job per recipient inside the request transaction ([ADR-026](../decisions/0026-moderation-admin-controls.md)).
- `jobs.autoRun`: `process.env.JOBS_AUTORUN !== 'false'` ⇒ `[{ cron: '*/2 * * * * *', allQueues: true, limit: 20 }]` else `[]`. `jobs.shouldAutoRun` mirrors the flag. Scheduling (`schedule` on tasks) is handled by the same cron (`handleSchedules`). The 2-second poll starts a newly queued or pulled-forward job quickly ([ADR-040](../decisions/0040-immediate-sync-and-status.md)).
- **Kubernetes** (*Planned (M6)*; `node cli.mjs worker` is `pnpm worker` from source today): web pods `JOBS_AUTORUN=false`; worker pod (1 replica, `Recreate`) runs `node cli.mjs worker` from the same image ([ADR-023](../decisions/0023-small-image-with-bundled-cli-scripts.md)): it calls `getPayload({ config, cron: true })` with `JOBS_AUTORUN=true`, so Payload's own autoRun cron handles schedules and runs all queues every 2 seconds — without shipping the Payload CLI. Payload's schedule handling records the next scheduled job in the DB, so even an accidental second worker would not double-queue a schedule slot. SIGTERM → `payload.destroy()` (stops crons, closes the DB) before exit.
- **Fallback without a worker** (documented, not the default): a Kubernetes CronJob running `curl -X GET http://<web-service>/api/payload-jobs/run?allQueues=true&limit=20` with `Authorization: Bearer $CRON_SECRET` every minute (`concurrencyPolicy: Forbid`). The built-in endpoint also calls `handleSchedules` (verified in `payload/dist/queues/endpoints/run.js`). Downsides: long syncs run inside an HTTP request on a web pod (use the internal Service, not the Ingress, to avoid proxy timeouts) and are interrupted by web rollouts (Payload retries them).
- **Manual triggers**: root endpoint `POST /api/sync/:task` (`task ∈ posts | projects | contributors`): admin user **or** `Authorization: Bearer $CRON_SECRET`; makes the task runnable now (queues a job, or pulls a future, queued, or retrying job forward). A job that is already **processing** and still heartbeating is reused (`202 { alreadyQueued: true }`). A processing job with no heartbeat for five minutes is released and started again. When this process has `JOBS_AUTORUN` on, it also calls `runByID` after the response. Admin buttons on the Post Sources, Projects and Contributors lists and on `/admin/sync` (`beforeListTable`, admins only). Retry rules: [§11.4](sync.md#114-triggers-retries-and-admin-buttons). `jobs.access.{run,queue,cancel}` = admin or `CRON_SECRET`.
- **Orphaned jobs** (`src/jobs/recover.ts`): a live sync heartbeats its Payload job every 15 seconds. On init, a process with `JOBS_AUTORUN` on releases every `processing` job it is not itself heartbeating, then rechecks every 30 seconds and releases jobs whose heartbeat is older than five minutes. The same recovery also starts from the website Payload client and **Sync now**, because Payload caches the instance and `onInit` may not run again after a reload. Matching `running` `sync-runs` rows are marked `failed` with `Interrupted because the job runner stopped.` Web pods with `JOBS_AUTORUN=false` skip recovery so they cannot unlock a job the worker is still running.

---

## 10. Email

- Adapter: `@payloadcms/email-nodemailer` with SMTP transport from `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`/`SMTP_PASS` (auth only when user set), `defaultFromAddress = EMAIL_FROM_ADDRESS`, `defaultFromName = EMAIL_FROM_NAME`. Mailpit locally.
- Templates in `src/email/templates/*.tsx` with `@react-email/components`, rendered to HTML **and** plain text (`render(…, { plainText: true })`). Shared `Layout` (portal name, footer, preferences link). Strings in one `src/email/messages.ts` (keys + English text, ready for translation later).

| Template | Trigger | Recipients | Content |
|---|---|---|---|
| `submissionToModerators` | T1, T3, T4 by regular user | users with role moderator/admin, `notifications.moderation = true`, email set, ≠ author | type, title, author, submission date, link to admin edit view, link to `/admin/moderation` |
| `entryApproved` | T5 by someone other than the author | author with `notifications.ownEntries = true` | title, link to the entry's portal page (`/news/{slug}`, `/resources/{slug}`, `/projects/{slug}`) |
| `verifyEmail` | self-registration (Payload `auth.verify`, custom `generateEmailHTML/Subject`) | the new user | "Activate your account" link `/admin/users/verify/{token}` (Payload's built-in verify view, then sign in) |
| `entryRejected` | T6 by someone other than the author | author with `notifications.ownEntries = true` | title, reason, link to edit in admin |
| `invitation` | admin creates a user without OAuth (afterChange, `operation === 'create'`, no provider IDs) | the new user | "An account was created for you…", set-password link `/admin/reset/{token}` (valid 7 days) |
| `forgotPassword` | Payload `forgotPassword` (custom `generateEmailHTML/Subject`) | requester | reset link `/admin/reset/{token}` (valid 1 h) |

The `verifyEmail` and `forgotPassword` emails are sent by Payload inside the request (built-in auth flows, not our jobs); they are small, and a failure is returned to the user, who can retry.

De-duplication: notifications are queued only on a status **transition** (into `pending`, `published` via moderation, `rejected`). Retrying a `sendEmail` job never re-renders another recipient.

`entryApproved` is also sent when a moderator publishes someone else's entry with **Publish changes** while its latest status was not `published` ([ADR-026](../decisions/0026-moderation-admin-controls.md)). Templates: `src/email/render.ts` (data types per template) and `src/email/templates/Layout.tsx` (`ActionEmail` with optional detail lines and a secondary link).

---

## 13. Storage

- `@payloadcms/storage-s3` for `media` (prefix `media/`) and `post-media` (prefix `post-media/`): `bucket = S3_BUCKET`, `config = { endpoint: S3_ENDPOINT, region: S3_REGION, forcePathStyle: S3_FORCE_PATH_STYLE === 'true', credentials }`, `disablePayloadAccessControl: true`, `generateFileURL: ({ filename, prefix }) => \`${S3_PUBLIC_URL}/${prefix}/${filename}\``. No local disk writes (`upload.disableLocalStorage` implied by the plugin).
- **Public delivery = Garage's own web endpoint** (decided 2026-10-10, [ADR-006](../decisions/0006-storage-s3-garage-public-endpoint.md)): the bucket has website access enabled (`garage bucket website --allow`), and Garage's web endpoint (port 3902, `root_domain` = the files host) is exposed on its own public host, e.g. `https://files.example.org`. `S3_PUBLIC_URL` points to that host; no CDN and no separate "S3 public URL" service. Locally, set `S3_PUBLIC_URL` to the Garage web endpoint of that environment (DDEV defaults: [`docs/ddev.md`](../../docs/ddev.md)).
  - In Kubernetes, Garage is operated separately from this chart (it is shared infrastructure); its web endpoint gets its own Ingress/TLS there. The portal chart only receives `S3_ENDPOINT` (S3 API, can be cluster-internal) and `S3_PUBLIC_URL` (public web host).
  - Caching: Payload gives each upload a unique file name within a collection (it appends a suffix on collisions), so a long `Cache-Control` (`public, max-age=604800`) is safe. `@payloadcms/storage-s3` 3.90.2 has no option to set object metadata on upload (verified in M1), so the header is added by the Ingress in front of Garage's web endpoint (Garage only returns `Cache-Control` stored on the object). Next.js image optimization caches its variants independently. Not `immutable`: a deleted file's name can be reused later. A CDN can be put in front later by changing only `S3_PUBLIC_URL`.
- E2E: `S3_KEY_PREFIX=e2e` prepended to prefixes (or a separate bucket) so tests never touch dev files. Implemented in `src/plugins/storage.ts`.
- `next.config.ts`: absolute upload URLs are **not** listed in `images.remotePatterns`. That list is baked into the image at build time, and `S3_PUBLIC_URL` differs per deployment ([ADR-033](../decisions/0033-image-build-without-database.md)). `src/imageLoader.ts` sends absolute URLs to `GET /media-image`, which allowlists the request-time origins of `S3_PUBLIC_URL` and `NEXT_PUBLIC_SERVER_URL`, refuses redirects, and resizes with `sharp`. Relative URLs still use `/_next/image`. DDEV check (done in M0): the Garage public hostname resolves inside the web container to the DDEV router and the mkcert CA is trusted via `NODE_EXTRA_CA_CERTS`, but it resolves to a private IP, which Next.js 16 refuses to optimize (SSRF guard). The `/media-image` route fetches the configured file host anyway (the operator named it). `images.dangerouslyAllowLocalIP` stays on only when `NODE_ENV === 'development'`, for the built-in optimizer. See [`docs/ddev.md`](../../docs/ddev.md).

---

## 17. Observability

*Planned (M6)* ([roadmap M6.3](../roadmap.md#m63-opentelemetry)). Today: Payload's pino logger writes JSON to stdout (`LOG_PRETTY=true` switches local runs to Payload's pino-pretty destination: colorize, `translateTime`, ignore `pid`/`hostname`), and jobs and moderation write one structured summary line per run or refusal.

- `src/instrumentation.ts` (Next.js) → `register()` imports `./instrumentation.node` when `NEXT_RUNTIME === 'nodejs'`; `onRequestError` records the exception on the active span and logs it with `payload.logger`.
- `src/otel/sdk.ts` (shared by web and worker): `@opentelemetry/sdk-node` `NodeSDK` started **only if** `OTEL_EXPORTER_OTLP_ENDPOINT` is set; exporters `@opentelemetry/exporter-{trace,metrics,logs}-otlp-proto`; standard `OTEL_*` variables (`OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf`, `OTEL_EXPORTER_OTLP_HEADERS` for Grafana Cloud). Instrumentations from `@opentelemetry/auto-instrumentations-node` limited to `http`, `undici`, `mongodb`, `mongoose`, `pino`, `dns`(off), `fs`(off). Resource: `service.name` (`OTEL_SERVICE_NAME`), `service.version` (`APP_VERSION` build arg / `package.json`), `deployment.environment.name`, `k8s.*` from `OTEL_RESOURCE_ATTRIBUTES` set by Helm via the downward API, plus `@opentelemetry/resource-detector-container`.
- Worker: same SDK loaded with `NODE_OPTIONS=--import ./dist/otel/register.js` (compiled to JS in the image).
- Logs: Payload's pino logger (`logger` config: JSON to stdout, level `LOG_LEVEL`; `LOG_PRETTY=true` uses Payload's `defaultLoggerOptions` pretty stream for local terminals), `instrumentation-pino` injects `trace_id`/`span_id` and forwards records to the OTel logs exporter.
- Spans: per job task (`job.syncPosts` …, attributes `job.id`, `job.queue`, counts), per sync item failure as span events; Local API calls traced through MongoDB/Mongoose instrumentation + a span around each moderation action.
- Metrics (OTel naming; Prometheus names in brackets):
  - `plc.sync.items` counter, attrs `plc.sync.job`, `plc.sync.result` (`created|updated|unchanged|hidden|unhidden|skipped|failed`) [`plc_sync_items_total`]
  - `plc.sync.runs` counter, attrs job, `outcome` (`success|partial|failed`) [`plc_sync_runs_total`]
  - `plc.sync.duration` histogram, unit `s` [`plc_sync_duration_seconds`]
  - `plc.moderation.pending` observable gauge, attr `plc.collection` [`plc_moderation_pending`]
  - `plc.moderation.submissions_refused` counter [`plc_moderation_submissions_refused_total`]
  - `plc.email.sent` counter, attrs `plc.email.template`, `outcome` (`success|failure`) [`plc_email_sent_total`]
  - HTTP server/client duration from instrumentations (`http.server.request.duration`, `http.client.request.duration`).
- `deploy/grafana/dashboard.json`: requests, errors (5xx rate), latency p50/p95, job runs, sync results, moderation queue, emails. Alert suggestions in `docs/deployment.md`.

---

## 18. Deployment model

The image in §18.1 is implemented ([ADR-033](../decisions/0033-image-build-without-database.md)). The Helm chart in §18.3 is still *Planned (M6)* ([roadmap M6.5](../roadmap.md#m65-helm-chart)). Locally the CLI entry point `src/cli/index.ts` runs through `tsx`; the image runs the bundled `cli.mjs`.

### 18.1 Image
Multi-stage `Dockerfile` (Node 24 alpine, `corepack` pnpm, `pnpm install --frozen-lockfile`, `next build` with `output: 'standalone'`). The install stage copies `pnpm-workspace.yaml` with `package.json` and `pnpm-lock.yaml`, because that file approves dependency build scripts (`allowBuilds`) and pnpm 11 fails the install without it. `.dockerignore` omits `tests/` and the Playwright and Vitest config files, because `next build` typechecks them and they import `tests/`:
- `runner` stage, user `node` (uid 1000), `NODE_ENV=production`, based on `node:24-alpine`; contains **only** the Next.js standalone output plus one bundled script ([ADR-023](../decisions/0023-small-image-with-bundled-cli-scripts.md)):
  - `/app` = standalone server (`server.js`, traced `node_modules`, `.next/static`, `public`).
  - `/app/cli.mjs` = `src/cli/index.ts` bundled with `esbuild` ([ADR-033](../decisions/0033-image-build-without-database.md)). Application code and npm packages are bundled. `sharp` stays external (its native binary is already in the standalone trace). `next/cache` is a no-op stub because the worker has no Next.js cache. Subcommands:
    - `node cli.mjs migrate` → `getPayload({ config })` → `payload.db.migrate({ migrations })` (explicit list from `src/migrations/index.ts`, so no migration-directory scan at runtime).
    - `node cli.mjs seed` → idempotent production seed.
    - `node cli.mjs worker` → long-running jobs worker (§9).
    - `node cli.mjs self-test` → imports the config, every task, the migrations and the production seed without connecting to the DB; run as a `RUN` step in the Dockerfile. `sharp` must resolve from the standalone `node_modules`.
  - No TypeScript sources, no Payload CLI, no full `node_modules`, no pnpm in the final stage. Target: well under 400 MB uncompressed. Measured 2026-11-25 without Docker (it is not installed in the web container): standalone directory 85 MB, `cli.mjs` 15 MB, plus `.next/static` and `public` copied on top of `node:24-alpine`. The owner records the `docker image inspect` size after `docker build` on the host.
- Locally the same entry point runs through `tsx` (`pnpm migrate`, `pnpm seed`, `pnpm seed:dev`, `pnpm worker`; `seed-dev` is a local-only subcommand that refuses `NODE_ENV=production`); the Payload CLI (`pnpm payload migrate:create`, `generate:types`) stays a dev tool. `pnpm test-login` is a separate local script that prints a `/test/login` URL; it is not bundled into `cli.mjs`.
- Bundling note for M6: `payload-oauth2` 1.0.21 publishes ESM with extensionless relative imports, which plain Node cannot resolve (Next.js, `tsx` and Vitest with `server.deps.inline` can). `esbuild` must bundle it into `cli.mjs` instead of leaving it external.
- `ARG APP_VERSION` → `ENV APP_VERSION` (OTel `service.version`).
- Default `CMD ["node", "server.js"]`; the worker and the migrate Job override the command.
- **Build:** `docker build --build-arg APP_VERSION=<version> .` Docker is not installed in the web container; build on the host, or let the Release workflow build and push `linux/amd64` to GHCR ([§18.4](#184-releases-and-the-container-registry)). `node cli.mjs self-test` passed against a standalone production build produced here with MongoDB unreachable.

### 18.2 Runtime configuration (env)
Existing: `DATABASE_URI`, `PAYLOAD_SECRET`, `NEXT_PUBLIC_SERVER_URL`, `CRON_SECRET`, `GITHUB_TOKEN`, `GITHUB_CLIENT_ID/SECRET`, `GOOGLE_CLIENT_ID/SECRET`, `ADMIN_GITHUB_LOGINS`, `ADMIN_EMAILS`, `S3_*`, `SMTP_*`, `EMAIL_FROM_*`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `OTEL_*`.
Added in M1/M2: `JOBS_AUTORUN` (default `true`), `LOG_LEVEL` (default `info`), `S3_KEY_PREFIX` (empty; `e2e` in tests). `LOG_PRETTY` (empty; set to `true` locally to pretty-print logs). `APP_VERSION` is set by the image build argument (empty in `.env` for local development). `DEPLOYMENT_ENVIRONMENT` is still planned with OpenTelemetry (mapped into `OTEL_RESOURCE_ATTRIBUTES`). `TEST_LOGIN` / `TEST_LOGIN_SECRET` enable `/test/login` on local and **dev** deployments only; production leaves both unset ([ADR-041](../decisions/0041-test-login.md)).

`NEXT_PUBLIC_*` are inlined at build time: the image is built per environment, or (preferred) GA ID and server URL are read at runtime on the server and passed to client components as props ([ADR-013](../decisions/0013-next-public-env-at-runtime.md)).

### 18.3 Helm chart `deploy/helm/payload-cms-community-portal`

```
Chart.yaml
values.yaml
values.schema.json
values-production.example.yaml
README.md                     # values table (helm-docs if available)
templates/
  _helpers.tpl
  NOTES.txt
  configmap.yaml              # non-secret env (server URL, S3 endpoint/bucket/region/public URL, SMTP host/port, OTEL endpoint/protocol, JOBS_AUTORUN, LOG_LEVEL)
  secret.yaml                 # only if secret.create=true (local testing)
  serviceaccount.yaml
  deployment-web.yaml         # replicas, probes (/api/health/live, /api/health/ready), JOBS_AUTORUN=false
  deployment-worker.yaml      # replicas: 1, strategy Recreate, command: node cli.mjs worker (worker.enabled=true)
  cronjob-jobs.yaml           # optional alternative to the worker (worker.mode=cronjob): curl /api/payload-jobs/run every minute
  job-migrate.yaml            # helm.sh/hook: pre-install,pre-upgrade; hook-delete-policy: before-hook-creation,hook-succeeded; node cli.mjs migrate && node cli.mjs seed
  service.yaml
  ingress.yaml                # hosts, TLS, annotations
  hpa.yaml                    # optional (autoscaling.enabled)
  pdb.yaml                    # optional (podDisruptionBudget.enabled)
```

Secrets: `existingSecret` name (keys: `DATABASE_URI`, `PAYLOAD_SECRET`, `CRON_SECRET`, `GITHUB_TOKEN`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `SMTP_USER`, `SMTP_PASS`, `OTEL_EXPORTER_OTLP_HEADERS`), loaded with `envFrom.secretRef`. Downward API env `K8S_POD_NAME`, `K8S_NAMESPACE_NAME`, `K8S_NODE_NAME` → `OTEL_RESOURCE_ATTRIBUTES=k8s.pod.name=$(K8S_POD_NAME),k8s.namespace.name=$(K8S_NAMESPACE_NAME),k8s.node.name=$(K8S_NODE_NAME),deployment.environment.name=…,service.version=<image tag>`.

Validation: `helm lint` and `helm template` with defaults and `values-production.example.yaml` (no cluster).

### 18.4 Releases and the container registry

[ADR-034](../decisions/0034-release-it-and-github-image-publish.md), [ADR-039](../decisions/0039-develop-branch-container-images.md). Operator steps: [`docs/releases.md`](../../docs/releases.md).

- `release-it` (`.release-it.json`) bumps `package.json`, writes the next `CHANGELOG.md` section from Conventional Commits since the previous `v*` tag, commits `chore: release v${version}`, and pushes the annotated tag and the GitHub release. npm publish is off (`private: true`).
- `.github/workflows/ci.yml` runs on every pull request and on pushes to `develop` and `main` ([ADR-042](../decisions/0042-pull-request-ci.md)): lint, catalog extract, typecheck, `pnpm build`, unit and integration tests, Playwright, and a production image build. Unit and e2e jobs start Garage, the same S3 store as local development and production ([ADR-043](../decisions/0043-ci-garage-instead-of-minio.md)). CI caches the pnpm store, `.next/cache`, Playwright browsers and Docker layers ([ADR-047](../decisions/0047-ci-dependency-and-browser-caches.md)). The `ci` job passes only when those jobs pass, and is the check to require before merge.
- `.github/workflows/release.yml` is `workflow_dispatch` on `main`. It runs lint, `pnpm i18n:extract` (the tree must stay clean) and typecheck, then release-it.
- `.github/workflows/image.yml` checks out that tag and pushes `ghcr.io/<github.repository>:<version>` (`linux/amd64`, `APP_VERSION` build-arg). A version with no pre-release id is also tagged `latest`. The Release workflow calls this after a real (not dry-run) release. A pushed `v*` tag or a manual run of this workflow rebuilds an existing version. A tag created by the Release workflow's `GITHUB_TOKEN` does not start a second run.
- A push to `develop` runs the same workflow and pushes `sha-<full hash>` and `sha-<short hash>`. `APP_VERSION` is the full hash. After the push, `dev` is moved to that image only if the commit is still the tip of `origin/develop`. Develop images are not tagged `latest`.
- The image name for this repository is `ghcr.io/payload-community/payload-community-website`. Helm values will point at that name when the chart lands (M6.5).
