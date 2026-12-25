# ADR-045: About and Home pages explain the catalog

- Status: Proposed
- Proposed: 2026-12-24
- Revised: 2026-12-25 — About and listing notes describe Projects instead of Plugins and Builds ([ADR-046](0046-projects-collection.md)). The copy migration rewrites leftover Home Collection list `plugins`/`builds` values so the Local API update validates against the current schema.

## Context

The official Payload website has no catalog of community plugins, no public contribution rating, and no other social recognition for people and organizations in the ecosystem. The portal already collects those lists, but the seeded About page was three short sentences and the Home hero did not say why the site exists.

`pnpm seed` never updates an existing document ([§20](../architecture/data-model.md#20-seeding)), so already-deployed environments would keep the short copy unless a migration rewrites it. Editors may also have replaced the seeded text.

This decision was first recorded as ADR-038 on `main`. On `develop`, ADR-038 is the two-level header navigation, so the catalog-copy decision is ADR-045.

## Decision

1. The seeded About article explains why the portal exists and how projects, contributions and organizations are collected. The Home hero gets a short version of the same introduction and a link to `/about`.
2. The Projects, Contributors, core Contributors and Organizations listings add a brief note on how their stats are gathered, with a link to the matching About section.
3. Migration `20261224_210000_about_and_home_copy` rewrites the Home intro and About article only when the published page still contains the previous seed phrases. Customized pages are left alone. Fresh installs receive the new copy from seed after migrate. Because this migration runs before `plugins_to_projects` and Payload validates the whole page on update, leftover Home Collection list values `plugins` and `builds` are rewritten to Projects in the same update.
4. Rich-text headings on CMS pages get slug `id`s so those listing links can open the matching About section.

## Consequences

- Existing environments pick up the new Home and About copy during the migrate Job, without changing seed's create-if-missing rule.
- An editor who already rewrote Home or About keeps their text and can paste the new copy by hand if they want it.
- Heading ids apply to every CMS rich-text heading, including Community and Privacy.
