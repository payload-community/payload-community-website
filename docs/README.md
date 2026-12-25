# Documentation

- [Getting started](getting-started.md): local setup from source, database, seeding, test accounts and `/test/login`. The public site URL is `NEXT_PUBLIC_SERVER_URL`.
- [Local setup with DDEV](ddev.md): DDEV containers, add-ons, default service URLs and DDEV-specific troubleshooting.
- [Website development](development.md): translations, data access, caching, SEO and tests for the public website.
- [Moderation guide](moderation.md): the moderation queue, actions and emails, for moderators and admins.
- [Synchronization guide](sync.md): post and plugin sync schedules, manual runs and troubleshooting.
- [Continuous integration](ci.md): pull request checks, Conventional Commit titles for pull requests and merge requests, `feat/*` and `fix/*` branch names, and the `ci` status to require before merge.
- [Releases](releases.md): cutting a version, the generated changelog, develop-branch images, and the container image on GHCR.
- [Deployment](deployment.md): running the container image, including migrations and seed (`node cli.mjs migrate`, `node cli.mjs seed`).

Specifications and architecture decisions are in [`spec/`](../spec/README.md).
