# Deployment

How to run the published container image. Image tags and the release workflow are in [Releases](releases.md). Local setup from source is in [Getting started](getting-started.md); the DDEV stack is in [Local setup with DDEV](ddev.md). The Helm chart is still on the [roadmap](../spec/roadmap.md).

The image is `ghcr.io/payload-community/payload-community-website`. Working directory inside the container is `/app`. The default command starts the website (`node server.js`). The same image also runs the jobs worker and the database setup commands.

Use the bundled `cli.mjs` for migrations, seed, and the worker.

## Migrations and seed

Run these once against a new database, and again after deploying a version that adds migrations. Both commands are safe to run again. Run them as a separate step before starting the website or the worker.

Inside a running container, or as the container command:

```bash
node cli.mjs migrate
node cli.mjs seed
```

From the host, override the default command. Pass the same environment the website uses (`DATABASE_URI`, `PAYLOAD_SECRET`, and the other variables in [`.env.example`](../.env.example)). MongoDB must be reachable from the container.

```bash
docker run --rm --env-file .env \
  ghcr.io/payload-community/payload-community-website:<tag> \
  node cli.mjs migrate

docker run --rm --env-file .env \
  ghcr.io/payload-community/payload-community-website:<tag> \
  node cli.mjs seed
```

Replace `<tag>` with a release version, `dev`, or a `sha-<hash>` tag from [Releases](releases.md).

- `migrate` applies the Payload migrations bundled in the image (indexes and content fixes).
- `seed` creates missing base content: the Payload blog source, the Home, Community, About and Privacy policy pages, and the header and footer menus while they are empty. It leaves existing documents unchanged.

`seed-dev` is for local development only. The image sets `NODE_ENV=production`, and that command refuses to run.

Do not set `TEST_LOGIN` or `TEST_LOGIN_SECRET` in production. A non-production cluster may set both to enable `/test/login` ([getting started](getting-started.md#database-seeding-and-accounts)).

On Kubernetes the planned install/upgrade Job runs both steps in order: `node cli.mjs migrate && node cli.mjs seed`.

## Website and worker

```bash
# Website (default command)
docker run --rm --env-file .env -p 3000:3000 \
  -e JOBS_AUTORUN=false \
  ghcr.io/payload-community/payload-community-website:<tag>

# Jobs worker
docker run --rm --env-file .env \
  ghcr.io/payload-community/payload-community-website:<tag> \
  node cli.mjs worker
```

Set `JOBS_AUTORUN=false` on the website when a separate worker runs the jobs. The worker polls every 2 seconds.
