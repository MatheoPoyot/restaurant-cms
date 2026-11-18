#!/bin/sh
# Pulls the new image and restarts the app; puts the previous image back if it does not become healthy.
# GitHub Actions runs it over SSH with a key that can only start this script (docs/deploy.md).
set -eu
cd "$(dirname "$0")"

running=$(docker compose ps -q app)

if [ -n "$running" ]; then
  image=$(docker inspect -f '{{.Config.Image}}' "$running")   # e.g. ghcr.io/<owner>/restaurant-cms:latest
  docker tag "$(docker inspect -f '{{.Image}}' "$running")" restaurant-cms:previous
  # Migrations are not reversible: keep a copy of the database from just before they run.
  mkdir -p -m 700 backups
  docker compose exec -T postgres pg_dump -U restaurant -Fc restaurant > backups/before-deploy.tmp
  mv backups/before-deploy.tmp backups/db-before-deploy.dump
fi

docker compose pull app
if docker compose up -d --wait --wait-timeout 60 app; then
  docker image prune -f > /dev/null
  echo "$(date -Iseconds) deployed $(docker compose images -q app)"
  exit 0
fi

echo "$(date -Iseconds) the new version is not healthy, rolling back" >&2
docker compose logs --tail 80 app >&2
if [ -n "$running" ]; then
  docker tag restaurant-cms:previous "$image"
  docker compose up -d --wait --wait-timeout 60 app
  echo "previous version restored" >&2
fi
exit 1
