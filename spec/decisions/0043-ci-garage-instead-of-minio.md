# ADR-043: CI runs Garage instead of MinIO

- Status: Proposed
- Proposed: 2026-12-24

## Context

[ADR-042](0042-pull-request-ci.md) started MinIO in the unit and e2e jobs as a stand-in for Garage. Docker Hub and Quay no longer allow an anonymous pull of `minio/minio`, so that workflow used a third-party MinIO image and the MinIO client.

The application already stores uploads in Garage ([ADR-006](0006-storage-s3-garage-public-endpoint.md)). Garage is AGPL-3.0, maintained by Deuxfleurs, and publishes `dxflrs/garage` on Docker Hub. Version 2.6.0 was released on 2026-11-24. A single CI node can start with `--single-node --default-bucket`.

Other S3 servers were not needed. Running the same store removes the stand-in and exercises Garage's path-style API and public web endpoint.

## Decision

The CI unit and e2e jobs start `dxflrs/garage:v2.6.0` with [`.github/garage.toml`](../../.github/garage.toml) and [`.github/scripts/start-garage.sh`](../../.github/scripts/start-garage.sh).

- Region `garage`, bucket `garage`, path-style requests.
- The bucket is opened for website access. `S3_PUBLIC_URL` is `http://garage.localhost:3902`.
- Credentials are throwaway values in the workflow file.

## Consequences

- CI uploads go through the same S3 implementation as local development and production.
- The MinIO startup script and the MinIO client download are removed.
- A Garage major upgrade is a deliberate image-tag change.
