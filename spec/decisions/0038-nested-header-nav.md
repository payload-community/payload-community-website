# ADR-038: Two-level website header navigation

- Status: Proposed
- Proposed: 2026-12-23
- Revised: 2026-12-24 — Plugins became Projects; Builds left the Community submenu ([ADR-046](0046-projects-collection.md)).
- Revised: 2026-12-25 — Marketplace sits between News and Projects; Organizations moved to the Marketplace submenu ([ADR-048](0048-marketplace-section.md)).
- Revised: 2026-12-25 — Projects submenu: Plugins, Builds, Examples ([ADR-049](0049-project-example-type-and-type-pages.md)).

## Context

The seeded header grew to nine top-level items after Contributors and Organizations landed (F1). The brief still lists a flat seven-item menu, and the Header global only stored a flat `navItems` array of links. A two-level menu keeps the bar usable: Home, News, Organizations, Projects, Community (Contributors, Resources), About.

The Community page at `/community` must stay reachable. Header items remain CMS-editable. Seed never rewrites a populated header, so existing environments need a migration.

## Decision

1. **Schema:** each header `navItems` row may have an optional `children` array of the same `link()` field. The footer stays flat.
2. **Community:** the parent label is a link to `/community`. On desktop the submenu opens on hover and from a separate disclosure button (keyboard and touch; WCAG 2.2 AA), aligned to the left edge of the parent item. Reuse the existing Radix dropdown; no new npm package.
3. **Active state:** `aria-current="page"` stays on the current page link. The parent looks active when its own path or any child path matches.
4. **Mobile:** the hamburger menu lists the parent as a link and indents its children.
5. **Seed and migration:** empty headers get the nested default from seed. The `nested_header_nav` migration rewrites a previous default flat header (seven original URLs, or those plus Contributors and Organizations) and leaves customized menus alone.

## Consequences

- Admins can add or reorder submenu items in the Header global.
- A parent that is only a dropdown (no URL) is not required by the seed; the renderer still needs a parent URL, matching the current `link()` field.
- Brief navigation wording is proposed in [P15](../open-questions.md).
