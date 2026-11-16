#!/bin/sh
# Daily backup of the database and uploaded images, keeping 7 days.
# cron: 15 3 * * * /opt/restaurant-cms/backup.sh >> /opt/restaurant-cms/backup.log 2>&1
set -eu
cd "$(dirname "$0")"
DEST="${BACKUP_DIR:-$PWD/backups}"
STAMP="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$DEST"
chmod 700 "$DEST"

docker compose exec -T postgres pg_dump -U restaurant -Fc restaurant > "$DEST/db-$STAMP.dump"
docker run --rm -v restaurant-cms_media:/media:ro -v "$DEST":/backup alpine:3 \
  tar czf "/backup/media-$STAMP.tar.gz" -C /media .

find "$DEST" -name 'db-*.dump' -mtime +7 -delete
find "$DEST" -name 'media-*.tar.gz' -mtime +7 -delete
echo "$(date -Iseconds) backup ok: $STAMP"
