#!/bin/sh
# Back up the bundled Compose database and the API's /data mount as a pair.
set -eu
umask 077

usage() {
  echo "Usage: $0 backup DESTINATION | verify BACKUP_DIRECTORY" >&2
  exit 2
}

api_stopped=
work=
sandbox=
cleanup() {
  if [ -n "$api_stopped" ]; then docker compose start api >&2 || echo 'Restart the API with docker compose start api' >&2; fi
  if [ -n "$sandbox" ]; then docker rm -fv "$sandbox" >/dev/null || true; fi
  if [ -n "$work" ]; then rm -rf -- "$work"; fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

counts() {
  docker exec "$1" psql -X -Atq -v ON_ERROR_STOP=1 -U opengym -d opengym -c '
    SELECT
      (SELECT count(*) FROM opengym_profiles),
      (SELECT count(*) FROM opengym_documents),
      (SELECT count(*) FROM opengym_imports WHERE name = $$data-dir-json-v1$$);'
}

checksums() {
  (cd "$1" && sha256sum database.dump data.tar counts)
}

verify() {
  folder=$1
  image=$2
  checksums "$folder" | cmp -s "$folder/SHA256SUMS" - || {
    echo 'Backup checksum mismatch' >&2
    return 1
  }

  # This PostgreSQL instance has no network or live mounts. Its volume goes away with it.
  sandbox=$(docker run --rm -d --network none --label org.opengym.fixture=restore -e POSTGRES_USER=opengym -e POSTGRES_DB=opengym \
    -e POSTGRES_HOST_AUTH_METHOD=trust "$image")
  tries=0
  until docker exec "$sandbox" pg_isready -q -h 127.0.0.1 -U opengym -d opengym; do
    tries=$((tries + 1))
    [ "$tries" -lt 60 ] || { echo 'Restore database did not start' >&2; return 1; }
    sleep 1
  done
  docker exec -i "$sandbox" pg_restore -U opengym -d opengym \
    --no-owner --no-privileges --exit-on-error --single-transaction < "$folder/database.dump"
  docker exec -i "$sandbox" sh -ec '
    mkdir /restore-data
    tar -xf - -C /restore-data
    test -s /restore-data/secret
  ' < "$folder/data.tar"
  restored=$(counts "$sandbox")
  [ "$restored" = "$(cat "$folder/counts")" ] && [ "${restored##*|}" = 1 ] || {
    echo 'Restored record counts or import marker do not match' >&2
    return 1
  }
  docker rm -fv "$sandbox" >/dev/null
  sandbox=
}

[ "$#" -eq 2 ] || usage
case "$1" in
  backup)
    mkdir -p -- "$2"
    root=$(cd "$2" && pwd -P)
    api=$(docker compose ps --status running -q api)
    postgres=$(docker compose ps --status running -q postgres)
    if [ -z "$api" ] || [ -z "$postgres" ]; then
      echo 'Start the migrated Compose API and bundled PostgreSQL before taking a backup' >&2
      exit 1
    fi
    # One backup per API container on this host, even with different destinations.
    exec 9>>"${TMPDIR:-/tmp}/opengym-backup-$api.lock"
    flock -n 9 || { echo 'A backup is already running for this API' >&2; exit 1; }
    [ "$(docker compose ps --status running -q api)" = "$api" ] || {
      echo 'The API stopped or changed while starting this backup' >&2
      exit 1
    }
    if ! docker compose exec -T api bun -e '
      const url = new URL(process.env.DATABASE_URL)
      if (url.hostname !== "postgres" || (url.port && url.port !== "5432") || url.pathname !== "/opengym") process.exit(1)
    ' >/dev/null 2>&1; then
      echo 'This command requires the bundled Compose PostgreSQL service' >&2
      exit 1
    fi
    data_source=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/data"}}{{.Source}}{{end}}{{end}}' "$api")
    case "$root/" in
      "$data_source/"*) echo 'Choose a backup destination outside DATA_DIR' >&2; exit 1 ;;
    esac
    [ -n "$data_source" ] || { echo 'The API has no /data mount' >&2; exit 1; }
    image=$(docker inspect -f '{{.Image}}' "$postgres")
    work=$(mktemp -d "$root/.opengym-XXXXXX")
    name="opengym-$(date -u +%Y%m%dT%H%M%SZ)-${work##*-}"

    # Quiesce database writers and media changes while creating the paired snapshot.
    api_stopped=1
    docker compose stop api >&2
    docker exec "$postgres" pg_dump -U opengym -Fc opengym > "$work/database.dump"
    counts "$postgres" > "$work/counts"
    docker run --rm --network none --volumes-from "$api:ro" --entrypoint tar "$image" \
      -cf - -C /data . > "$work/data.tar"
    docker compose start api >&2
    api_stopped=
    checksums "$work" > "$work/SHA256SUMS"
    verify "$work" "$image"
    mv -- "$work" "$root/$name"
    work=
    echo "$root/$name"
    ;;
  verify)
    verify "$2" postgres:17-alpine
    echo 'Verified PostgreSQL and DATA_DIR restore'
    ;;
  *) usage ;;
esac
