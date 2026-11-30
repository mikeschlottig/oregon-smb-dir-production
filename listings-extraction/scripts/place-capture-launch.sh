#!/usr/bin/env bash
# Start place-capture.sh outside the caller's process tree (same reason and method as kwsweep-launch.sh).
set -euo pipefail
for a in "$@"; do case "$a" in *[!A-Za-z0-9._/-]*) echo "refusing: $a" >&2; exit 2 ;; esac; done
[ $# -eq 2 ] || { echo "usage: place-capture-launch.sh <queue.jsonl> <run>" >&2; exit 2; }
/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe -NoProfile -Command \
  "Start-Process -WindowStyle Hidden -FilePath wsl.exe -ArgumentList '-d Ubuntu-24.04 -u mikes -- /home/mikes/oregon-smb-directory/listings-extraction/scripts/place-capture.sh $1 $2'" </dev/null
