#!/bin/bash
# Checks a deployed site from outside, the way a browser reaches it:   deploy/check.sh https://dealersleft.com
# It makes one private table, joins it and listens to its event stream through the proxy. Run it after
# every deployment and after any change to the Caddyfile: the tests in test/ never go through Caddy.
set -u
U="${1:?usage: check.sh <site address, e.g. https://dealersleft.com>}"; U="${U%/}"
BROWSER='Accept-Encoding: gzip, deflate, br, zstd'
fail=0; say() { printf '%-9s %s\n' "$1" "$2"; [ "$1" = "FAILED" ] && fail=1; return 0; }

code=$(curl -s -o /dev/null --max-time 10 -w '%{http_code}' "$U/")
[ "$code" = 200 ] && say ok "the page answers" || say FAILED "the page answered $code"

status=$(curl -s --max-time 10 "$U/api/status")
case "$status" in *'"ok":true'*) say ok "status: $status";; *) say FAILED "no status from /api/status";; esac

enc=$(curl -sI --max-time 10 -H "$BROWSER" "$U/js/ui.js" | tr -d '\r' | awk -F': ' 'tolower($1)=="content-encoding"{print $2}')
[ -n "$enc" ] && say ok "files arrive compressed ($enc)" || say FAILED "files arrive uncompressed"

table=$(curl -s --max-time 10 -X POST -H 'Content-Type: application/json' -d '{"gameId":"hearts","options":{},"public":false}' "$U/api/create" | grep -o '[A-Z]\{6\}' | head -1)
if [ -z "$table" ]; then say FAILED "could not make a table"; else
  pid="check$(date +%s)abcdef"
  curl -s -o /dev/null --max-time 10 -X POST -H 'Content-Type: application/json' -d "{\"room\":\"$table\",\"pid\":\"$pid\",\"action\":{\"type\":\"join\",\"name\":\"Check\"}}" "$U/api/action"
  # The stream never ends, so curl is cut off after five seconds; what matters is what arrived by then.
  got=$(curl -s -N --compressed --max-time 5 "$U/api/events?room=$table&pid=$pid" 2>/dev/null | grep -c '^data: {"code":"'"$table"'"')
  [ "$got" -ge 1 ] && say ok "a shared table's event stream arrives (table $table)" || say FAILED "the event stream sent nothing in 5 s: the proxy is holding it back (is 'encode' in the Caddyfile?)"
  curl -s -o /dev/null --max-time 10 -X POST -H 'Content-Type: application/json' -d "{\"room\":\"$table\",\"pid\":\"$pid\",\"action\":{\"type\":\"leave\"}}" "$U/api/action"
fi
[ $fail = 0 ] && echo "all good" || { echo "something is wrong"; exit 1; }
