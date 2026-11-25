# ADR-037: Public contributor data and opt-out

- Status: Proposed
- Proposed: 2026-11-25

## Context

The Contributors pages ([ADR-035](0035-contribution-rating.md)) publish GitHub logins, avatars and contribution counts for people who may never have signed up to the portal. That data is already public on GitHub, but listing it on this site still needs a clear privacy story and a way to opt out (GDPR).

## Decision

1. **Public fields only**: login, avatar URL (`https://avatars.githubusercontent.com/u/{githubId}`), contribution counts and linked organizations. No email, no private repository activity.
2. **Opt-out**: admins set `contributors.hidden = true`. Hidden contributors are excluded from public reads (`access.read` returns a `where` clause), listings, organization ratings and sitemaps. The sync keeps updating their stored data so un-hiding is instant.
3. **Registered members**: linking is by `users.githubId === contributors.githubId`. Disconnecting GitHub clears the member badge but does not hide the public contributor row.
4. **Privacy policy**: the production seed's privacy page includes a paragraph that explains the public GitHub contribution listing and how to request removal (contact / open an issue). Existing deployments edit the page by hand (seed never updates existing documents).
5. **Account deletion**: anonymizing a portal account does not hide the public contributor row (it is GitHub data). Memberships are removed; the contributor stays listed under their GitHub login unless an admin hides them.

## Consequences

- Opt-out needs an admin action in v1 (no self-service hide form yet; can be added later).
- Existing privacy pages are not rewritten by a migration; only new seeds and the open-question note cover them.
