#!/usr/bin/env bash
# A verified backup must succeed before retention can remove older scheduled backups.
set -euo pipefail
umask 077

if [[ $# != 2 || ! $2 =~ ^[1-9][0-9]*$ ]]; then
  echo "Usage: $0 DESTINATION KEEP_COUNT" >&2
  exit 2
fi
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
mkdir -p -- "$1"
backup_root=$(cd -- "$1" && pwd -P)
keep=$2
exec 8>"$backup_root/.schedule.lock"
flock -n 8 || exit 0
log=$(mktemp "$backup_root/.run-XXXXXX")
finish() {
  result=$?
  trap - EXIT
  cat -- "$log"
  mv -- "$log" "$backup_root/last-run.log"
  status=$(mktemp "$backup_root/.status-XXXXXX")
  if (( result == 0 )); then state=success; else state=failure; fi
  printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$state" > "$status"
  mv -- "$status" "$backup_root/status"
  if (( result != 0 )); then
    echo "openGym scheduled backup failed. See $backup_root/last-run.log" >&2
    if command -v notify-send >/dev/null; then
      notify-send --urgency=critical 'openGym backup failed' "See $backup_root/last-run.log" || true
    fi
  fi
  exit "$result"
}
trap finish EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
# The underlying command restarts the API before restoring the snapshot for verification.
bash scripts/instance-backup.sh backup "$backup_root" > "$log" 2>&1

mapfile -t backups < <(find "$backup_root" -regextype posix-extended -mindepth 1 -maxdepth 1 -type d \
  -regex '.*/opengym-[0-9]{8}T[0-9]{6}Z-[a-zA-Z0-9]+' | sort -r)
for (( index=keep; index<${#backups[@]}; index++ )); do
  backup=${backups[index]}
  # Only folders produced by the backup command qualify for scheduled retention.
  if [[ -f $backup/SHA256SUMS && -f $backup/database.dump && -f $backup/data.tar && -f $backup/counts ]]; then
    rm -rf -- "$backup" >> "$log" 2>&1
  fi
done
