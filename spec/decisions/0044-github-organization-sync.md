# ADR-044: GitHub organization sync

- Status: Proposed
- Proposed: 2026-12-24
- Revised: 2026-12-24 — scan published projects of every type ([ADR-046](0046-projects-collection.md)).

## Context

Organizations ([ADR-036](0036-organizations.md)) are self-service only, so `/organizations` stays empty until someone creates a group by hand. Project repositories already identify a GitHub owner. Many of those owners are GitHub Organizations (`ExtantApe`, `payloadcms`); others are personal accounts. Contribution scores already exist per repository, so an organization ranking can follow the work done on that owner's project repos without waiting for portal memberships.

## Decision

1. **Auto-create** a portal organization for each GitHub **Organization** that owns at least one published, visible, non-fork project repository. Personal GitHub accounts stay individual contributors.
2. **Owner type** comes from GitHub `owner.login` and `owner.type`, stored on projects by `syncProjects`. `syncContributors` upserts the organizations, links `contribution-repositories.organization`, and hides imported organizations that no longer own a published project. Hidden organizations are not deleted.
3. **Adopt** an existing organization with the same `githubLogin`: keep its name, description, website and owner; set `githubOwnerType` and un-hide it.
4. **Imported organizations** have no portal owner. Moderators and admins can edit name, description and website. Users still create and manage their own organizations, and can join any organization. Claiming an imported organization is out of scope.
5. **Contributor links**: `contributors.organizations` is the union of GitHub organizations of repositories the person contributed to and portal memberships of a linked user.
6. **Rating**: for an organization with `githubOwnerType = Organization`, `rating.{period}` is the sum of ecosystem contribution scores on that organization's project repositories (hidden contributors excluded). Manual organizations without a GitHub Organization login keep the ADR-036 member-score rating. `coreRating` stays the sum of members' core scores. `payloadcms/payload` stays out of organization ratings ([ADR-035](0035-contribution-rating.md)).
7. **`githubLogin`** is unique when set ([ADR-024](0024-unique-optional-fields-partial-indexes.md)).

## Consequences

- `/organizations` fills from project owners after the next contributor sync, once project sync has stored `ownerType`.
- A contributor appears under a GitHub organization without signing up or joining.
- Community organizations without a GitHub Organization login still rank by members' total ecosystem scores.
- Project sync stores two extra GitHub fields; no new npm libraries.
