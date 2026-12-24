#!/usr/bin/env bash
# Start MinIO for CI tests. Docker Hub and Quay no longer publish minio/minio
# for anonymous pulls, so the server comes from the Chainguard image.
set -euo pipefail

: "${S3_ACCESS_KEY_ID:?}"
: "${S3_SECRET_ACCESS_KEY:?}"
: "${S3_BUCKET:?}"

mkdir -p /tmp/minio-data
sudo chown 65532:65532 /tmp/minio-data
docker run -d --name minio -p 3900:9000 \
  -e MINIO_ROOT_USER="${S3_ACCESS_KEY_ID}" \
  -e MINIO_ROOT_PASSWORD="${S3_SECRET_ACCESS_KEY}" \
  -v /tmp/minio-data:/data \
  cgr.dev/chainguard/minio server /data

for _ in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:3900/minio/health/live >/dev/null; then
    break
  fi
  sleep 1
done
curl -fsS http://127.0.0.1:3900/minio/health/live >/dev/null

curl -fsSL -o /tmp/mc \
  https://github.com/minio/mc/releases/download/RELEASE.2025-08-13T08-35-41Z/mc.linux-amd64.RELEASE.2025-08-13T08-35-41Z
chmod +x /tmp/mc
/tmp/mc alias set local http://127.0.0.1:3900 "${S3_ACCESS_KEY_ID}" "${S3_SECRET_ACCESS_KEY}"
/tmp/mc mb --ignore-existing "local/${S3_BUCKET}"
/tmp/mc anonymous set download "local/${S3_BUCKET}"
