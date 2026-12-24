# Continuous integration

Every pull request, and every push to `develop` or `main`, runs [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) ([ADR-042](../spec/decisions/0042-pull-request-ci.md)).

| Job | Command |
|---|---|
| `checks` | `pnpm lint`, `pnpm i18n:extract` (no catalog diff), `pnpm typecheck`, `pnpm build` |
| `test` | `pnpm test:unit` with MongoDB and MinIO |
| `e2e` | `pnpm test:e2e` with MongoDB, MinIO and Mailpit. MinIO runs from `cgr.dev/chainguard/minio` because Docker Hub no longer publishes `minio/minio`. Playwright waits for `/sign-in`, which returns 200 before the home page is seeded. |
| `image` | Production `Dockerfile` build, no registry push |
| `ci` | Passes only when the jobs above pass |

Require the **`ci`** check on `develop` and `main` so a pull request cannot merge until those jobs succeed. That setting lives in the repository rules; the workflow file does not turn it on.

The [Release](releases.md) workflow still repeats lint, catalog extract and typecheck before it publishes. Develop and release images are still built by the Container image workflow after the commit is on the branch or tag.
