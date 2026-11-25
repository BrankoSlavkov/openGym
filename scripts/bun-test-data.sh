#!/bin/sh
# Refresh the isolated Bun test stack from the main Compose stack's database and media.
# Stop the test API before running. The main database and ./data are only read.
set -eu
cd "$(dirname "$0")/.."
compose_test() { docker compose -f docker-compose.bun-test.yml "$@"; }
[ -d data ] || { echo "no ./data folder" >&2; exit 1; }
[ -z "$(compose_test ps --status running -q api)" ] || {
  echo "stop the Bun test API before refreshing its data" >&2
  exit 1
}

umask 077
dump=$(mktemp)
trap 'rm -f "$dump"' EXIT
docker compose exec -T postgres pg_dump -U opengym -Fc opengym > "$dump"
compose_test up -d --wait postgres
compose_test exec -T postgres pg_restore -U opengym -d opengym \
  --clean --if-exists --no-owner --no-privileges --exit-on-error --single-transaction < "$dump"

rm -rf data-bun-test
mkdir -p data-bun-test coach-auth-bun-test
# Give the copy its own VAPID keys so it cannot notify the real profile's devices.
for entry in secret uploads shared; do
  if [ -e "data/$entry" ]; then cp -a "data/$entry" data-bun-test/; fi
done
grep -qx 'data-bun-test/' .git/info/exclude 2>/dev/null || printf 'data-bun-test/\ncoach-auth-bun-test/\n' >> .git/info/exclude
echo "Bun test database and data-bun-test/ refreshed."
