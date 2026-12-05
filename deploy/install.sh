#!/usr/bin/env bash
# Sets up Card Table on a fresh Ubuntu machine: Node, Caddy, a service user, the service itself.
# Not yet run against a real server. Read it before running it.
#
#   sudo ./install.sh example.com https://github.com/you/cardtable.git
#
# Run it again to update: it pulls the latest code and restarts the service
# (a restart closes the tables in play, so pick a quiet moment).
set -euo pipefail

DOMAIN="${1:?usage: install.sh <domain> <git url>}"
REPO="${2:?usage: install.sh <domain> <git url>}"
APP=/home/cardtable/app

apt-get update
apt-get install -y nodejs caddy git unattended-upgrades

major="$(node --version | sed 's/^v\([0-9]*\).*/\1/')"
if [ "$major" -lt 18 ]; then
  echo "Node $major is too old (18 or newer is needed). Install a newer Node, then run this again." >&2
  exit 1
fi

id cardtable >/dev/null 2>&1 || useradd --system --create-home --shell /usr/sbin/nologin cardtable
if [ -d "$APP/.git" ]; then
  sudo -u cardtable git -C "$APP" pull --ff-only
else
  sudo -u cardtable git clone "$REPO" "$APP"
fi

if [ ! -f /etc/cardtable.env ]; then
  sed "s#https://example.com#https://$DOMAIN#" "$APP/deploy/cardtable.env.example" > /etc/cardtable.env
fi
cp "$APP/deploy/cardtable.service" /etc/systemd/system/cardtable.service
sed "s/example\.com/$DOMAIN/g" "$APP/deploy/Caddyfile" > /etc/caddy/Caddyfile

systemctl daemon-reload
systemctl enable cardtable
systemctl restart cardtable
systemctl reload caddy

echo "Done. Card Table should answer at https://$DOMAIN once the DNS record points here."
echo "Settings are in /etc/cardtable.env (set TIP_URL there to show the Buy Me a Coffee link)."
