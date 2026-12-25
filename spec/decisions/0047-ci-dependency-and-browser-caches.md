# ADR-047: CI caches Next.js builds and Playwright browsers

- Status: Proposed
- Proposed: 2026-12-25
- Revised: 2026-12-25

## Context

Pull request CI ([ADR-042](0042-pull-request-ci.md)) already caches the pnpm store and the Docker image layers. The last completed run on `develop` still spent about five minutes. The `checks` job rebuilt Next.js with no `.next/cache` (`Compiled successfully in 44s`). The `e2e` job ran `playwright install --with-deps chromium` on every run and downloaded Chrome for Testing, the headless shell and FFmpeg.

Playwright publishes `mcr.microsoft.com/playwright` with browsers and OS libraries already installed. That image does not fit this workflow: the `e2e` job starts Garage with host `docker run` ([ADR-043](0043-ci-garage-instead-of-minio.md)), and a job container does not get the runner Docker daemon. The image is about 1 GB compressed; a cold pull on a GitHub-hosted runner is typically 15–30s. Playwright 1.64.0 publishes `v1.64.0-resolute` for the current `ubuntu-latest` image (Ubuntu 26.04). Playwright's CI notes say restoring a browser cache can take about as long as the download; caching the binaries is still the fallback when the image is unused.

After the browser cache landed, `--with-deps` still took about 22s on every `e2e` run. The runner already had Chromium's shared libraries (`libnss3`, `libgbm1`, `xvfb` and the rest). Apt only installed extra fonts and `xfonts-*`, then upgraded Pango. Those packages cannot be stored in `actions/cache`.

MongoDB service health checks used a 10s interval. GitHub then waited through 2s, 4s and 8s backoffs, so a ready database still held the `test` and `e2e` jobs for about 15–25s.

## Decision

- Cache `.next/cache` in the `checks` job, keyed on the lockfile and the Next.js sources.
- Cache `~/.cache/ms-playwright` in the `e2e` job, keyed on the `@playwright/test` version. Install Chromium with `playwright install chromium`, without `--with-deps`.
- Keep the `e2e` job on `ubuntu-latest` with a host Playwright install, so Garage can still start with host Docker.
- Probe MongoDB every 2s (`--health-interval 2s`, `--health-retries 30`).
- Set `NEXT_TELEMETRY_DISABLED=1` on the CI workflow.

## Consequences

- The first run after a Playwright or Next.js cache miss still downloads browsers or rebuilds from scratch, then later runs restore those caches.
- The extra Playwright fonts (`fonts-ipafont-gothic`, `fonts-wqy-zenhei`, `fonts-unifont` and the `xfonts-*` packages) are not installed in CI. The e2e suite checks behaviour, not screenshots. If a later runner image drops a Chromium shared library, browser launch fails and `--with-deps` can return.
- A Playwright upgrade changes the cache key. The image tag would have needed the same bump.
- Garage stays a host `docker run`, so CI continues to match [ADR-043](0043-ci-garage-instead-of-minio.md).
