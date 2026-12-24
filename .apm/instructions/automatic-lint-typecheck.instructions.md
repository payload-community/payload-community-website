---
description: Payload types, Lingui extract, ESLint and TypeScript run automatically once after the harness finishes; do not run them by hand.
applyTo: "**"
---

# Automatic generate, lint and typecheck

A Stop hook runs once when the agent turn finishes. It does not run after every file edit. When related files changed, it runs:

- `pnpm generate:types` after Payload schema changes
- `pnpm i18n:extract` after Lingui website source or catalog changes
- `pnpm lint` and `pnpm typecheck` after JS/TS or related config changes

If a command fails, the hook sends a follow-up with the diagnostics.

- Do not spend time running `pnpm generate:types`, `pnpm i18n:extract`, `pnpm lint`, `pnpm lint:fix`, or `pnpm typecheck` yourself as a finishing step.
- Those results must still be correct. If the hook reports failures, fix them and finish; the hook will run again.
- Run those commands yourself only when you are changing the hook or the related configs/scripts, or when the user explicitly asks.
- Other checks (`pnpm test`, `pnpm generate:importmap`, Helm lint) stay manual unless a task says otherwise.
