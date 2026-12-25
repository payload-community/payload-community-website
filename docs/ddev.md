# Local setup with DDEV

This page is the DDEV-specific local environment. General commands, seeding, tests and OAuth apps are in [Getting started](getting-started.md). Always set `NEXT_PUBLIC_SERVER_URL` to the URL DDEV actually serves; do not assume a hostname in application config.

DDEV configuration is kept locally and is not committed (`/.ddev` is gitignored). After changing files in `.ddev/`, run `ddev restart` on the host.

## Prerequisites

- [DDEV](https://ddev.com/) with the project's add-ons (MongoDB, Garage S3, Mailpit, Playwright) already configured in `.ddev/`.
- Node.js 24 and pnpm are provided by the container (corepack). Use **pnpm only**.

Work happens **inside the DDEV `web` container** (`plc-web`). The project root inside the container is `/app`. Do not run `ddev` commands from inside the container.

Never edit files marked `#ddev-generated` in `.ddev/`. The add-on config `.ddev/config.generic-app.yaml` exposes Next.js port 3000 through the DDEV router.

## First-time setup

On the host:

```bash
ddev start
ddev ssh            # or attach your editor to the web container
```

Inside the container, follow [Getting started](getting-started.md#first-time-setup): copy `.env` if needed, then `pnpm install`, `pnpm migrate`, `pnpm seed:dev` and `pnpm dev`.

Read the HTTPS URL from `ddev describe` (primary URL) and put that value in `NEXT_PUBLIC_SERVER_URL` with no trailing slash. A typical project named `plc` is served at `https://plc.ddev.site`.

| What | Typical DDEV URL |
| --- | --- |
| Website | value of `NEXT_PUBLIC_SERVER_URL` (often `https://plc.ddev.site`) |
| Admin panel | `${NEXT_PUBLIC_SERVER_URL}/admin` |
| Uploaded files (Garage web endpoint) | `${S3_PUBLIC_URL}/media/...` (often `https://garage.plc.ddev.site:3902/media/...`) |
| Mailpit (outgoing email) | DDEV Mailpit HTTPS URL (often `https://plc.ddev.site:8026`) |

Inside the container the Next.js server is also reachable at `http://localhost:3000`.

## Environment variables

[`.env.example`](../.env.example) ships DDEV-oriented defaults. Fill in secrets; keep these service values unless `ddev describe` shows different hosts:

| Variable | DDEV value / notes |
| --- | --- |
| `DATABASE_URI` | `mongodb://db:db@mongo:27017/plc?authSource=admin` (service `mongo`, user/password `db`/`db`) |
| `NEXT_PUBLIC_SERVER_URL` | Primary DDEV HTTPS URL, no trailing slash. Also the base of the OAuth callback URLs. |
| `S3_ENDPOINT` | `http://garage:3900` (S3 API, inside the DDEV network) |
| `S3_REGION` / `S3_BUCKET` | `garage` / `garage` |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | Garage key created by the DDEV add-on |
| `S3_FORCE_PATH_STYLE` | `true` |
| `S3_PUBLIC_URL` | Garage web endpoint from the host browser, no trailing slash (often `https://garage.plc.ddev.site:3902`) |
| `SMTP_HOST` / `SMTP_PORT` | `127.0.0.1` / `1025` (Mailpit) |

Mailpit's API inside the container is `http://127.0.0.1:8025/api/v1/`. E2E tests use that API.

In DDEV, Garage's public hostname is a private IP. `/media-image` fetches it because it is the configured `S3_PUBLIC_URL`. See [Getting started: uploads and images](getting-started.md#uploads-and-images).

Playwright browsers are installed by the DDEV Playwright add-on. If Playwright reports a missing browser, run `pnpm exec playwright install chromium`.

## OAuth apps

Register callbacks from the same `NEXT_PUBLIC_SERVER_URL` you put in `.env`. With the typical `plc` hostname those URLs are:

| Provider | Callback URL |
| --- | --- |
| GitHub | `https://plc.ddev.site/api/users/oauth/github/callback` |
| Google | `https://plc.ddev.site/api/users/oauth/google/callback` |

Use `https://plc.ddev.site` (or the URL from `ddev describe`) as the GitHub homepage URL and the Google authorized JavaScript origin. Full console steps are in [Getting started: OAuth apps](getting-started.md#oauth-apps). Create separate OAuth apps for this DDEV environment and for each deployed environment.

## Agent notes

- Run `pnpm`, `node` and `npx` inside the web container. Ask the user to run host commands such as `ddev restart`.
- App database `plc`; E2E database `plc_test`. Tests use a separate S3 key prefix.
- Helm v4 may be installed, but there is **no cluster**: only `helm lint` / `helm template`. Never deploy.
- Playwright: run headless (`DISPLAY=:0` exists for headed debugging).

## Troubleshooting

- **The DDEV HTTPS URL shows a 502 page:** the dev server is not running. Start `pnpm dev` inside the container.
- **Uploads fail with `getaddrinfo ... garage`, or Garage URLs return 502:** the Garage container is not running. Check `ddev describe` on the host and run `ddev restart`.
- **Port 3000 is already in use:** another `next dev` is running in the container. Stop it, or use the running one.
