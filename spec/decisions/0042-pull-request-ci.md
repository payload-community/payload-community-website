# ADR-042: Pull request CI, required before merge

- Status: Proposed
- Proposed: 2026-12-24

## Context

Pull request #1 merged with no GitHub checks. The repository only ran `Container image` on a push to `develop` and `Release` on a manual dispatch. After that merge, the develop image build failed:

```
src/migrations/20261224_120000_rename_sources_to_post_sources.ts(2,25): error TS2307: Cannot find module 'mongodb' or its corresponding type declarations.
```

`mongodb` is a transitive dependency. Local typecheck had not been required on the pull request, and the image build is the first clean `pnpm build` after merge.

[ADR-034](0034-release-it-and-github-image-publish.md) left `pnpm test` off CI because the suite needs MongoDB, Garage and Mailpit. GitHub-hosted runners can provide those as service containers.

## Decision

`.github/workflows/ci.yml` runs on every pull request and on pushes to `develop` and `main`.

| Job | What it runs |
|---|---|
| `checks` | `pnpm lint`, `pnpm i18n:extract` (the tree must stay clean), `pnpm typecheck`, `pnpm build` |
| `test` | `pnpm test:unit` against MongoDB 8 and MinIO |
| `e2e` | `pnpm test:e2e` against MongoDB 8, MinIO and Mailpit |
| `image` | `docker build` of the production `Dockerfile`, no push |
| `ci` | Succeeds only when the four jobs above succeed |

The `ci` job is the status check to require on `develop` and `main` before merge. Requiring that one name keeps the gate stable if a job is renamed later.

The Release workflow stays as it is: lint, catalog extract and typecheck, then release-it. The Container image workflow still publishes after a merge or a version tag.

## Consequences

- A pull request that fails lint, types, tests or the image build cannot merge once `ci` is a required check.
- Branch protection is a repository setting. The workflow alone does not block merge.
- CI uses throwaway credentials for MongoDB, MinIO and Payload. It does not read repository secrets.
- MinIO stands in for Garage. Both speak the S3 API with path-style URLs. The unit and e2e jobs start `cgr.dev/chainguard/minio`, because Docker Hub and Quay no longer allow an anonymous pull of `minio/minio`.
- Playwright waits for `/sign-in`. On an empty database `/` returns 404 until global setup seeds the home page, and that setup runs only after the readiness URL responds.
- Docs-only pull requests still run the full suite.
