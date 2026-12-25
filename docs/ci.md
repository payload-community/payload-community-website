# Continuous integration

Every pull request, and every push to `develop` or `main`, runs [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) ([ADR-042](../spec/decisions/0042-pull-request-ci.md)).

Title every GitHub pull request and merge request with a Conventional Commit (`feat:`, `fix:`, `chore:`, `docs:`, `test:`, and the other types listed in [`AGENTS.md`](../AGENTS.md)). A squash merge copies that title onto the target branch, and [releases](releases.md) build the changelog from those commits.

Name feature request branches `feat/<short-description>` and bugfix branches `fix/<short-description>`, following the same Conventional Commit types. Use lowercase kebab-case after the slash, for example `feat/project-type-filter` or `fix/login-redirect`.

| Job | Command |
|---|---|
| `checks` | `pnpm lint`, `pnpm i18n:extract` (no catalog diff), `pnpm typecheck`, `pnpm build` |
| `test` | `pnpm test:unit` with MongoDB and Garage |
| `e2e` | `pnpm test:e2e` with MongoDB, Garage and Mailpit. Garage is the same S3 store the app uses locally and in production (`dxflrs/garage`). Playwright waits for `/sign-in`, which returns 200 before the home page is seeded. Chromium comes from the Playwright browser cache when the `@playwright/test` version matches. CI installs the browser without `--with-deps`, because `ubuntu-latest` already has Chromium's shared libraries. |
| `image` | Production `Dockerfile` build, no registry push |
| `ci` | Passes only when the jobs above pass |

The `checks` job restores `.next/cache` so a later `pnpm build` can reuse the Next.js compiler cache. The pnpm store and the Docker image layers were already cached. Playwright runs on the Ubuntu runner so the job can start Garage with host Docker, and it skips the Playwright container image for that reason ([ADR-047](../spec/decisions/0047-ci-dependency-and-browser-caches.md)).

Require the **`ci`** check on `develop` and `main` so a pull request cannot merge until those jobs succeed. That setting lives in the repository rules; the workflow file does not turn it on.

The [Release](releases.md) workflow still repeats lint, catalog extract and typecheck before it publishes. Develop and release images are still built by the Container image workflow after the commit is on the branch or tag.
