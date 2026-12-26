# ADR-046: Projects collection replaces Plugins and Builds

- Status: Proposed
- Proposed: 2026-12-24
- Revised: 2026-12-25 — type `demo` renamed to `example`; type listing pages added; GitHub topic renamed to `payload-example` ([ADR-049](0049-project-example-type-and-type-pages.md)).

## Context

The portal listed GitHub `payload-plugin` repositories as Plugins and community forks as Builds. Builds were a separate moderated collection with extra fields (`basePayloadVersion`, `includedChanges`, `tags`) and their own listing. GitHub also has `payload-build` and `payload-demo` topics that the sync did not import. One collection with a type is enough for listing, moderation and sync.

## Decision

1. **Collection** `projects` (admin label Projects, public `/projects`) replaces `plugins` and `builds`. Required indexed `type`: `plugin` | `build` | `demo`. Plugin fields stay; build-only fields are dropped.
2. **Existing data:** MongoDB `plugins` is renamed to `projects` and every row gets `type: plugin`. Existing Builds documents are deleted. Type `build` and `demo` rows come later from GitHub sync or new submissions. Old `/plugins` and `/builds` URLs are removed with no redirects.
3. **Sync** `syncProjects` searches `topic:payload-plugin`, `topic:payload-build` and `topic:payload-demo` (each with `fork:true`). A repository found under more than one topic is stored once; type priority is `plugin` > `build` > `demo`. Imported `type` follows the winning topic. Manual projects keep the author’s `type`. Hide an imported project only when a complete run no longer finds it under any of the three topics. If any search fails or hits the 1,000-result cap, skip hiding.
4. **Contributors and organizations** scan every published, non-hidden, non-fork project with a GitHub `fullName`, including builds and demos, plus `payloadcms/payload` as core.
5. **Website:** one `/projects` listing with a type filter. Homepage CollectionList blocks may set `projectType` so “Popular plugins” stays plugin-only and “Featured builds” stays build-only. Header: Projects `/projects`; Community submenu is Contributors and Resources. Existing page copy that still names Plugins and Builds as separate sections is rewritten.
6. **Jobs and API:** `syncProjects`, `POST /api/sync/projects`. Existing `sync-runs.task = syncPlugins` rows are rewritten.

Least-effort defaults for remaining ambiguities are listed as open questions next to [P17](../open-questions.md).

## Consequences

- One moderated collection, one listing and one GitHub sync cover plugins, builds and demos.
- Historical Builds content is not migrated; those URLs 404.
- Contributor ratings include build and demo repositories.
- Detail pages stay at `/projects/{slug}` ([ADR-019](0019-detail-pages.md) still applies to Resources).
