#!/usr/bin/env bash
# Sets up Dealer's Left on a fresh Ubuntu machine: Node, Caddy, a service user, the service itself.
# Not yet run against a real server. Read it before running it.
#
#   sudo ./install.sh example.com https://github.com/you/dealersleft.git
#
# Run it again to update: it pulls the latest code and restarts the service
# (a restart closes the tables in play, so pick a quiet moment). Recorded results are kept in
# /var/lib/dealersleft, which an update does not touch.
set -euo pipefail

DOMAIN="${1:?usage: install.sh <domain> <git url>}"
REPO="${2:?usage: install.sh <domain> <git url>}"
APP=/home/dealersleft/app

apt-get update
apt-get install -y nodejs git curl gnupg unattended-upgrades debian-keyring debian-archive-keyring apt-transport-https

# Caddy from its own package source (https://caddyserver.com/docs/install), not Ubuntu's, which stays
# on the release it shipped with (2.6.2 of 2022 on Ubuntu 24.04) and gets few of the fixes since.
# Its updates are taken automatically like Ubuntu's own; an update restarts Caddy, which browsers
# ride out by reconnecting.
if [ ! -s /etc/apt/sources.list.d/caddy-stable.list ]; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt-get update
fi
echo 'Unattended-Upgrade::Origins-Pattern { "o=cloudsmith/caddy/stable"; };' > /etc/apt/apt.conf.d/52unattended-upgrades-caddy
# (keep the Caddyfile already there if the package brings its own; this script writes it further down)
DEBIAN_FRONTEND=noninteractive apt-get install -y -o Dpkg::Options::=--force-confold caddy

# A little swap. A small machine has no slack: with this, a burst of memory use slows it down for
# a moment instead of the kernel killing whatever is largest (which would be the game server).
if ! swapon --show | grep -q .; then
  fallocate -l 1G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# Kernel settings. BBR paces what it sends by measuring the path, which holds its speed on a phone's
# patchy connection where the default halves at every lost packet. And a connection that has been quiet
# (a table waiting for the next move) keeps its speed instead of starting slowly again.
modprobe tcp_bbr 2>/dev/null && echo tcp_bbr > /etc/modules-load.d/dealersleft.conf
{
  echo 'vm.swappiness=10'
  if sysctl -n net.ipv4.tcp_available_congestion_control | grep -qw bbr; then echo 'net.ipv4.tcp_congestion_control=bbr'; fi
  echo 'net.ipv4.tcp_slow_start_after_idle=0'
} > /etc/sysctl.d/60-dealersleft.conf
sysctl -p /etc/sysctl.d/60-dealersleft.conf

major="$(node --version | sed 's/^v\([0-9]*\).*/\1/')"
if [ "$major" -lt 18 ]; then
  echo "Node $major is too old (18 or newer is needed). Install a newer Node, then run this again." >&2
  exit 1
fi

id dealersleft >/dev/null 2>&1 || useradd --system --create-home --shell /usr/sbin/nologin dealersleft
if [ -d "$APP/.git" ]; then
  sudo -u dealersleft git -C "$APP" pull --ff-only
else
  sudo -u dealersleft git clone "$REPO" "$APP"
fi

if [ ! -f /etc/dealersleft.env ]; then
  sed "s#https://example.com#https://$DOMAIN#" "$APP/deploy/dealersleft.env.example" > /etc/dealersleft.env
fi
cp "$APP/deploy/dealersleft.service" /etc/systemd/system/dealersleft.service
cp "$APP/deploy/dealersleft-watch.service" "$APP/deploy/dealersleft-watch.timer" /etc/systemd/system/
sed "s/example\.com/$DOMAIN/g" "$APP/deploy/Caddyfile" > /etc/caddy/Caddyfile

systemctl daemon-reload
systemctl enable dealersleft
systemctl restart dealersleft
systemctl enable --now dealersleft-watch.timer
systemctl reload caddy

echo "Done. Dealer's Left should answer at https://$DOMAIN once the DNS record points here."
echo "Settings are in /etc/dealersleft.env (set TIP_URL there to show the Buy Me a Coffee link)."
echo "Recorded results are in /var/lib/dealersleft/results.jsonl. Copy that file somewhere safe now and then."
