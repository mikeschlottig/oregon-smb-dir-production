#!/usr/bin/env bash
# place-capture.sh <queue.jsonl> <run name>  — a long `lx run` queue in daytime batches of 60 places.
# Shares the kwsweep lock, and starts no batch from 20:00 to 06:00, so the nightly sweep (20:30, about 9 h) keeps its slot.
# Resume: run it again; finished places are skipped. Pause: touch output/<run>/STOP. A block or stale markup ends it.
# Launch detached: scripts/place-capture-launch.sh (a chat-owned shell dies with the chat).
set -uo pipefail
cd /home/mikes/oregon-smb-directory/listings-extraction
Q=$1; RUN=$2; OUT=output/$RUN; LOG=$OUT/capture.log; UV=/home/mikes/.local/bin/uv
mkdir -p "$OUT/batches"
exec 9> "$OUT/.capture.lock"; flock -n 9 || { echo "$(date -Is) already running" >> "$LOG"; exit 0; }
split -l 60 -d -a 4 --additional-suffix=.jsonl "$Q" "$OUT/batches/b"
echo "=== $(date -Is) start $Q" >> "$LOG"
for b in "$OUT"/batches/b*.jsonl; do
  [ -e "$b.ran" ] && continue
  while :; do
    [ -e "$OUT/STOP" ] && { echo "=== $(date -Is) STOP file" >> "$LOG"; exit 0; }
    h=$((10#$(date +%H)))
    free=$(df -BG --output=avail /mnt/c | tail -1 | tr -dc 0-9)
    [ "$free" -lt 12 ] && { echo "=== $(date -Is) stop: C: has ${free} GB" >> "$LOG"; exit 4; }
    if [ "$h" -ge 6 ] && [ "$h" -lt 20 ]; then
      flock -n -E 75 output/kwsweep/.lock "$UV" run -q --project . lx run "$b" --run "$RUN" --headless --yes >> "$LOG" 2>&1; rc=$?
      [ $rc -eq 0 ] && { touch "$b.ran"; break; }
      [ $rc -ne 75 ] && { echo "=== $(date -Is) exit $rc on $b" >> "$LOG"; exit $rc; }
    fi
    sleep 300
  done
done
echo "=== $(date -Is) queue finished" >> "$LOG"
