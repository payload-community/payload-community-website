# ADR-049: Project type Example and type listing pages

- Status: Proposed
- Proposed: 2026-12-25
- Revised: 2026-12-25 — GitHub sync searches `topic:payload-example` instead of `topic:payload-demo`.

## Context

[ADR-046](0046-projects-collection.md) stored the third project type as `demo`, matching the GitHub topic `payload-demo`. The public name for that type is **Example**. The `/projects` listing already filters by type, but Plugins, Builds and Examples were not reachable as their own pages or header items.

No project documents exist in current databases, so renaming the stored value does not need a data migration.

## Decision

1. **Type value:** `projects.type` is `plugin` | `build` | `example`. Admin and website labels use Example. GitHub sync searches `topic:payload-example`; a winning `payload-example` topic stores `type: example`. Type priority stays `plugin` > `build` > `example`.
2. **Type pages:** `/projects/plugins`, `/projects/builds` and `/projects/examples` reuse the Projects listing with the type locked. Search, topic filter, sort and pagination stay on that path. The type select is omitted. Each page has its own title and intro. Static routes win over `/projects/[slug]`, so a project whose slug is `plugins`, `builds` or `examples` would be unreachable; that collision is accepted.
3. **Main listing:** `/projects` still lists every type and keeps the type filter. Three small cards link to the type pages.
4. **Header:** Projects `/projects` gets submenu items Plugins, Builds and Examples, matching Marketplace and Community ([ADR-038](0038-nested-header-nav.md)).
5. **Seed and migration:** empty databases get the new header, home “All plugins” / “All builds” links and Example copy from seed. Migration `project_type_pages` rewrites those defaults on already-seeded environments and leaves customized headers and pages alone. Home CollectionList links that still point at `/projects?type=plugin` or `/projects?type=build` move to the type pages. Migration `payload_example_topic` rewrites the default About sentence that still names `payload-demo`.

Least-effort defaults for remaining ambiguities are listed as open questions next to [P19](../open-questions.md).

## Consequences

- Visitors can open a type listing from the header or from the Projects page without using the type filter.
- Repositories tagged only `payload-demo` are no longer imported. A complete sync hides previously imported examples that are not found under `payload-example`.
- Customized headers need a hand edit if they should gain the new submenu.
