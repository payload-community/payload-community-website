# ADR-048: Marketplace section for finding Payload developers

- Status: Proposed
- Proposed: 2026-12-25

## Context

[Issue #7](https://github.com/payload-community/payload-community-website/issues/7) asks for a **Marketplace** section where people who need Payload work can find experienced companies and developers, and developers can find jobs and tasks. The first iteration is explanatory text plus links, not a directory. Organizations currently sits in the top-level header and should move into a Marketplace submenu while keeping `/organizations`.

The issue does not specify a CMS page versus a hardcoded route, home/About copy, or where Marketplace sits in the header. Community and About are already CMS pages. Seed never updates existing documents, so deployed environments need a migration.

## Decision

1. **CMS page** at `/marketplace`, seeded like Community and About (low-impact hero and a content block). Admins edit it; moderators stay limited to the Community page. The existing `[slug]` route renders it.
2. **Copy:** explain the purpose of the section and link, with a short summary, to Payload Jobs on Discord, Self Promo on Discord, and `/contributors`. Those Discord URLs open a specific channel and require Discord membership; the page says so.
3. **Header:** Marketplace sits between News and Projects. The parent is a link to `/marketplace`, matching Community ([ADR-038](0038-nested-header-nav.md)). The submenu contains Organizations `/organizations` only. Organization listing and detail URLs stay unchanged.
4. **Home and About:** add Marketplace to the home sections overview and a short About mention, because those surfaces already list every public section. Keep the Organizations home card.
5. **Seed and migration:** empty databases get the page, header, home sections and About copy from seed. Migration `marketplace_section` creates the page if missing and rewrites the header, home sections overview and About article only when they still match the previous seeded defaults.

Least-effort defaults for remaining ambiguities are listed as open questions next to [P18](../open-questions.md).

## Consequences

- Editors can change the Marketplace text in Pages without a code change.
- Customized headers and rewritten Home or About pages are not overwritten; those environments need a hand edit if they want the new menu or copy.
- A later directory of developers and companies can replace or extend the CMS page without changing `/organizations`.
