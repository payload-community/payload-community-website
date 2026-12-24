# ADR-036: Organizations and memberships

- Status: Proposed
- Proposed: 2026-11-25
- Revised: 2026-12-24 — GitHub Organization sync, contributor links and repository-based ratings are in [ADR-044](0044-github-organization-sync.md). Membership, limits and self-service create/join stay as below.

## Context

The Contributors ranking ([ADR-035](0035-contribution-rating.md)) needs a way to group people by company or community. The owner wants self-service organizations with no moderation in v1, and organization ratings as the sum of members' ecosystem contribution scores.

## Decision

1. **Collections**: `organizations` (name, slug, description, website, optional `githubLogin` for the logo via `avatars.githubusercontent.com/{login}`, owner, system-set `memberCount` and `rating` / `coreRating` per period) and `organization-members` (organization + user, compound unique index).
2. **No moderation** for create or join. Moderators and admins can still edit or delete organizations.
3. **Limits**: each verified signed-in user may belong to at most `MAX_ORGANIZATIONS_PER_USER = 3` (including ones they own). Enforced the same way as the pending-submission limit ([ADR-008](0008-submission-limit-without-locking.md)): count before create, refuse with a public APIError.
4. **Membership**: users join themselves (`POST /api/organization-members`); the create hook forces `user = req.user` for non-admins. Owners cannot add other people. Leaving is a DELETE of the membership. The owner cannot leave their own organization (delete the org, or an admin reassigns ownership). Owners remove members in the admin via the join field.
5. **Owner on create**: a hook sets `owner = req.user` and creates the owner's membership. Deleting an organization deletes its memberships and refreshes contributor links.
6. **Rating**: a manual organization without a GitHub Organization login still uses the sum of `stats.ecosystem.{period}.score` over contributors linked to members who have a GitHub account. GitHub-backed organizations use repository contribution scores ([ADR-044](0044-github-organization-sync.md)). `coreRating` sums members' core scores. Recomputed when memberships change and after each contributor sync.
7. **Contributor link**: `isMember` is system-set from users' `githubId`. `contributors.organizations` (hasMany) combines contribution-based GitHub organizations and portal memberships ([ADR-044](0044-github-organization-sync.md)).

## Consequences

- One person can appear in up to three organization totals (memberships are not exclusive).
- Users without a connected GitHub account can still join; their score stays 0 until they connect.
- Account deletion anonymizes org ownership (`owner → null`) and removes memberships ([ADR-011](0011-account-deletion-anonymizes-content.md) extended).
- No new upload collection for logos.
