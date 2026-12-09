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

# The page names its files by fingerprint, and a file asked for that way may be kept for a year.
named=$(curl -s --max-time 10 "$U/" | grep -o 'js/all\.js?v=[0-9a-f]*' | head -1)
keep=$(curl -sI --max-time 10 "$U/$named" | tr -d '\r' | awk -F': ' 'tolower($1)=="cache-control"{print $2}')
case "$named|$keep" in js/all.js\?v=*immutable*) say ok "files are named by fingerprint and kept by browsers ($keep)";; *) say FAILED "files are not named by fingerprint, or not kept: '$named' '$keep'";; esac

case "$U" in https://*)
  hsts=$(curl -sI --max-time 10 "$U/" | tr -d '\r' | awk -F': ' 'tolower($1)=="strict-transport-security"{print $2}')
  [ -n "$hsts" ] && say ok "browsers are told to keep to HTTPS ($hsts)" || say FAILED "no Strict-Transport-Security header: is the 'header' line in the Caddyfile?"
  # HTTP/3 runs over UDP, which a firewall can close while everything else works: the site then offers
  # it and no browser ever gets it. This sends the first packet of a connection and waits for any answer.
  host="${U#https://}"; host="${host%%[:/]*}"
  if command -v python3 >/dev/null; then
    h3=$(python3 - "$host" <<'PY'
import os, socket, sys
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.settimeout(4)
p = bytes([0xc0]) + bytes.fromhex('1a2a3a4a') + bytes([8]) + os.urandom(8) + bytes([8]) + os.urandom(8)
try:
    s.sendto(p + bytes(1200 - len(p)), (socket.gethostbyname(sys.argv[1]), 443)); s.recvfrom(2048); print('yes')
except Exception:
    print('no')
PY
)
    [ "$h3" = yes ] && say ok "HTTP/3 is reachable (UDP 443 answers)" || say FAILED "nothing answers on UDP 443: HTTP/3 is offered but cannot be reached (is UDP 443 open in the firewall?)"
  fi
  # IPv6, if the name has such an address. A network without IPv6 cannot tell, so that is a note, not a failure.
  six=$(curl -6 -s -o /dev/null --max-time 8 -w '%{http_code}' "$U/" 2>/dev/null)
  if [ "$six" = 200 ]; then say ok "the page answers over IPv6"
  elif host "$host" 2>/dev/null | grep -q 'IPv6 address'; then say note "the name has an IPv6 address but it did not answer from here: no IPv6 on this network, or the firewall has lost its IPv6 rules"
  fi;;
esac

csp=$(curl -sI --max-time 10 "$U/" | tr -d '\r' | awk -F': ' 'tolower($1)=="content-security-policy"{print $2}')
case "$csp" in *"default-src 'none'"*"require-trusted-types-for"*) say ok "the page's policy allows only its own files";; *) say FAILED "the page's policy is missing or loose: ${csp:-none}";; esac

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
