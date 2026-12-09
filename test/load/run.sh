#!/bin/bash
# The whole load test, about five minutes: starts a throwaway copy of the server on port 8499 with its own
# empty data folder, measures it, and stops it. It never touches the server on 8377 or the real data.
#   npm run load            (or: bash test/load/run.sh)
# What each part shows, and the figures to compare against, are in README.md beside this file.
set -u
HERE=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$HERE/../.." && pwd)
export TPORT=${TPORT:-8499}
URL=http://127.0.0.1:$TPORT
WORK=$(mktemp -d "${TMPDIR:-/tmp}/dealersleft-load.XXXXXX"); mkdir "$WORK/data"
export OBS_LOG="$WORK/observe.log"
ulimit -Sn 20000 2>/dev/null || true   # thousands of connections at once; Node also raises its own limit

if curl -s -o /dev/null "$URL/api/info"; then echo "Something is already listening on port $TPORT: stop it, or set TPORT."; rm -rf "$WORK"; exit 1; fi
PORT=$TPORT HOST=127.0.0.1 DATA_DIR="$WORK/data" TRUST_PROXY=1 STATUS_TOKEN=load-test-status-token node --expose-gc --require "$HERE/observe.js" "$ROOT/server.js" > "$WORK/server.out" 2>&1 &
export SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null; rm -rf "$WORK"' EXIT
for i in $(seq 1 50); do grep -q 'is running' "$WORK/server.out" 2>/dev/null && break; sleep 0.2; done
grep -q 'is running' "$WORK/server.out" || { echo "The server did not start:"; cat "$WORK/server.out"; exit 1; }
status() { curl -s -H 'X-Forwarded-For: 10.240.0.1' -H 'Authorization: Bearer load-test-status-token' "$URL/api/status"; echo; }

echo "== first visit, bytes on the wire"
FILES="/ $(grep -oE '(src|href)="[^"]+\.(js|css|svg)"' "$ROOT/index.html" | sed -E 's/.*="([^"]+)"/\/\1/')"
for enc in identity gzip br; do
  n=0; for f in $FILES; do b=$(curl -s -o /dev/null -w '%{size_download}' -H "Accept-Encoding: $enc" -H 'X-Forwarded-For: 10.241.0.1' "$URL$f"); n=$((n + b)); done
  echo "$enc $n bytes"
done
cd "$HERE"
echo "== the page's files, 50 fetching at once, 10 s"; node static.js 50 10 full
echo "== the same for returning visitors (304)"; node static.js 50 10 304
echo "== the link preview picture, 500 at once"; node static.js 500 8 og; status
echo "== 300 requests from one address that never read the answer"; node slowread.js 300 /og.png
echo "== 2000 solo tables, all played at once"; node rooms.js 2000 400
echo "== after the players' pages close: the tables should all be gone within about 100 s"; status
for i in 1 2 3 4 5 6; do sleep 20; echo "+$((i * 20))s $(status)"; done
echo "== 6000 tables asked for from 6000 addresses, none joined (the cap is 5000)"; node fill.js 6000 0; status
echo "== the Daily Scatter board as it grows"; node daily.js
echo "== memory per table"; node --expose-gc memory.js 2000
echo DONE
