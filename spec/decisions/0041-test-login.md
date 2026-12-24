# ADR-041: Test login helper for manual and agent testing

- Status: Proposed
- Proposed: 2026-12-24
- Revised: 2026-12-24 — added `pnpm test-login`. With no email, the command signs in as the first `ADMIN_EMAILS` address. Arguments are positional: `pnpm test-login [email] [/path]`.

## Context

Manual testing and browser checks by agents often need a signed-in session as a specific user. Seed accounts share a known password, but OAuth and admin-created accounts get a random password ([§12.4](../architecture/auth.md#124-security-notes)). Payload 3.90.2 has no impersonation API. `payload.login()` needs a password. `admin.autoLogin` signs in one configured user without a `payload-token` cookie and would leak that identity onto the public website.

The helper must work on local DDEV and on the Kubernetes **dev** pod, including `pnpm start` and the production image (`NODE_ENV=production`). It must stay off in production. The dev site is treated as reachable, so an env flag alone is not enough.

## Decision

1. Add `/test/login` ([§12.5](../architecture/auth.md#125-test-login-manual-and-agent-testing)). It is enabled only when `TEST_LOGIN=true` and `TEST_LOGIN_SECRET` is set. Otherwise the route returns 404.
2. Mint a real Payload session with public APIs (`addSessionToUser`, `getFieldsToSign`, `jwtSign`, `generatePayloadCookie`), including `beforeLogin` so `ADMIN_*` still grants the admin role.
3. Require the shared secret on every request. GET login (bookmarkable URL) accepts the secret only from the query string or `X-Test-Login-Secret` header. Listing-page POST may use the unlock cookie `plc_test_login` plus a same-origin `Origin` check.
4. The page is a testing tool: English HTML, no Lingui, not linked from the website.
5. `pnpm test-login` prints the clickable URL (with the secret) so developers and agents do not assemble it by hand. With no email, it signs in as the first `ADMIN_EMAILS` address. Arguments are positional (`pnpm test-login [email] [/path]`); the return path defaults to `/`. The command is a local `tsx` script, not a production `cli.mjs` subcommand.

## Consequences

- Developers and agents can switch users without OAuth or a password reset.
- Anyone who can reach a deployment **and** knows `TEST_LOGIN_SECRET` can sign in as any verified user. Production must leave both variables unset. The Kubernetes dev secret may set them.
- Sessions created this way are normal Payload sessions (logout, `/api/users/me`, website and admin).
