# ADR-039: Container images for every `develop` commit

- Status: Proposed
- Proposed: 2026-12-23

## Context

[ADR-034](0034-release-it-and-github-image-publish.md) publishes a GHCR image only for a version tag. Work on `develop` has no image until the next release, so a cluster that should track the integration branch has nothing to pull.

The owner asked for a new image on every new commit to `develop`, with tags tied to that commit hash and a `dev` tag that always points at the latest develop build.

## Decision

`.github/workflows/image.yml` also runs on a push to `develop`. It builds the same `Dockerfile` for `linux/amd64` and pushes `ghcr.io/<repository>`:

| Tag | Meaning |
|---|---|
| `sha-<full 40-character commit>` | Immutable image for that commit |
| `sha-<7-character commit>` | Short alias of the same image |
| `dev` | Moving tag for the latest successful `develop` build |

`APP_VERSION` is the full commit hash. Develop images are not tagged `latest` or with a semver version.

Each commit has its own concurrency group, so a later push does not cancel an in-progress build. After the hash tags are pushed, the workflow moves `dev` only when `origin/develop` still points at that commit. An older build that finishes late therefore cannot overwrite `dev`.

Release builds stay on the existing path: `v*` tags, the Release workflow, and a manual dispatch with a version.

## Consequences

- A deployment can pin `sha-<hash>` or follow `dev`.
- Docs-only commits on `develop` also produce an image.
- Short SHA tags can theoretically collide; the full hash tag remains unique.
- `pnpm test` is still outside this workflow, same as the release image build.
