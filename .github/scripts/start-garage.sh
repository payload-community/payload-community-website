#!/usr/bin/env bash
# Start Garage for CI tests. The app stores files in Garage, and the official
# image is published on Docker Hub. MinIO's community image is not.
set -euo pipefail

: "${S3_ACCESS_KEY_ID:?}"
: "${S3_SECRET_ACCESS_KEY:?}"
: "${S3_BUCKET:?}"

root="$(cd "$(dirname "$0")/../.." && pwd)"
image="dxflrs/garage:v2.6.0"

if ! grep -qE '(^|[[:space:]])garage\.localhost([[:space:]]|$)' /etc/hosts; then
  echo "127.0.0.1 garage.localhost" | sudo tee -a /etc/hosts >/dev/null
fi

docker run -d --name garage \
  -p 3900:3900 -p 3902:3902 \
  -e GARAGE_RPC_SECRET="$(openssl rand -hex 32)" \
  -e GARAGE_DEFAULT_ACCESS_KEY="${S3_ACCESS_KEY_ID}" \
  -e GARAGE_DEFAULT_SECRET_KEY="${S3_SECRET_ACCESS_KEY}" \
  -e GARAGE_DEFAULT_BUCKET="${S3_BUCKET}" \
  -v "${root}/.github/garage.toml:/etc/garage.toml:ro" \
  "${image}" /garage server --single-node --default-bucket

for _ in $(seq 1 40); do
  if curl -sS -o /dev/null http://127.0.0.1:3900/; then
    break
  fi
  sleep 1
done
curl -sS -o /dev/null http://127.0.0.1:3900/

docker exec garage /garage bucket website --allow "${S3_BUCKET}"
