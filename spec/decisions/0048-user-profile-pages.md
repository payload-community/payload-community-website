# ADR-048: Public profile pages for users and contributors

- Status: Proposed
- Proposed: 2026-12-25

## Context

Issue [#9](https://github.com/payload-community/payload-community-website/issues/9) asks for a profile page for every registered user and every contributor, at `/u/{username}` with the document id as fallback. Contributors already have a public GitHub login; users did not have a username. Anonymous visitors could not read `users` ([ADR-017](0017-public-reads-through-access-control.md)).

## Decision

1. **One page per person** at `/u/{handle}`. The handle is the username when set, otherwise the GitHub login, otherwise the user or contributor id. `/u/{username}`, `/u/{githubLogin}` and `/u/{id}` all resolve to the same profile when they belong to that person.
2. **Users** get optional unique `username`, Lexical `bio`, and a `links` array. Usernames are 2–39 lowercase letters, numbers or hyphens, and cannot look like a MongoDB id. A username cannot take another person's GitHub login. GitHub sign-in and a migration fill an empty username from the GitHub login when that handle is free.
3. **Public reads**: verified users are readable anonymously. Field access keeps email, roles, provider IDs and notification settings private. Website queries still use `overrideAccess: false`. This replaces the ADR-017 rule that `users` had no public read; author names on posts still use `populatedAuthor`.
4. **Contributors** without an account use their GitHub login as the handle. Hidden contributors stay off public pages (ADR-037). A linked member and contributor share one profile.
5. **Editing**: the owner updates username, bio and links on `/account` or in the admin panel. The `/contributors` listing links each name to the profile.

## Consequences

- REST `GET /api/users` now returns public profile fields of verified users. Clients must not assume the collection is private.
- Existing privacy pages are not rewritten by a migration; the seed text mentions public profiles.
- Unregistered contributors cannot edit a bio or links until they create an account and link GitHub.
