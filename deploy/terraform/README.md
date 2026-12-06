# Terraform for AWS

Creates everything [docs/DEPLOY.md](../../docs/DEPLOY.md) describes: one Lightsail instance that
installs and starts Dealer's Left on its first boot, a fixed address, a firewall open to web traffic
only, and the DNS records.

**Not yet applied to a real account, and not validated: Terraform is not installed on the machine
this was written on.** Run `terraform validate` and read the `terraform plan` output before applying.

## What you need first

- Terraform 1.5 or newer, and AWS credentials for the account (`aws configure`, or `AWS_PROFILE`).
  Credentials never go in these files.
- The domain registered, anywhere.
- This repository pushed somewhere the instance can clone it without a password.

## Steps

```bash
cd deploy/terraform
cp terraform.tfvars.example terraform.tfvars   # then edit it
terraform init
terraform plan
terraform apply
```

Then:

1. If Terraform created the hosted zone, set the `name_servers` it prints as the domain's name
   servers at the registrar. (If the domain was registered through Route 53, use
   `create_zone = false` instead and skip this.)
2. Wait a few minutes: the instance installs Node and Caddy, and Caddy fetches the certificate once
   the domain resolves to the instance. Then open the `site` address.
3. In the Lightsail console, look at the instance's Networking tab and confirm the firewall shows
   only ports 80 and 443, the second for both TCP and UDP (and 22 for your own address, if you set
   `ssh_cidrs`).

## Things to know

- **Cost.** One Lightsail instance on the 1 GB plan with an IPv4 address (IPv6 comes with it),
  plus a Route 53 hosted zone if this creates one. Check current prices for both; they were not
  verified here.
- **The firewall.** Web traffic on 80 and 443 (TCP and UDP) over IPv4 and IPv6; SSH over IPv4
  only, from `ssh_cidrs`. Any edit to the firewall block makes Terraform replace the whole set,
  closing every port for a moment. On a live site make the change with
  `aws lightsail open-instance-public-ports` first, then `terraform apply -refresh-only`, and
  check that `terraform plan` has nothing left to do.
- **DNS records.** `A` and `AAAA` for the name and `www`, and a `CAA` record that lets only
  Let's Encrypt and ZeroSSL (Caddy's two authorities) issue certificates for the domain.
- **DNSSEC** is written but off. It has two switches in `terraform.tfvars`, to be turned on a
  day or more apart:
  1. `dnssec = true` creates a signing key in KMS (in us-east-1, about a dollar a month) and
     signs the zone. Nothing checks the signatures yet, so nothing can break. Confirm with
     `dig +dnssec dealersleft.com` that answers carry `RRSIG` records.
  2. `dnssec_publish = true` publishes the key's fingerprint (the DS record) at the registrar.
     It only works for a domain registered with Route 53 in this account. From then on, checking
     resolvers refuse any answer not signed by that key.
  After step two, never delete or disable the KMS key, or turn `dnssec` off, while the
  fingerprint is published: the name stops resolving for much of the internet until the
  fingerprint leaves caches, which takes a day or two. To back out, turn `dnssec_publish` off,
  wait two days, then turn `dnssec` off.
- **Size.** `bundle_id` defaults to the 1 GB plan (`micro_3_0`), one up from the smallest, chosen
  for headroom if the site gets a sudden crowd (see "A sudden crowd" in DEPLOY.md). Settle it
  before the first apply: changing it later replaces the instance.
- **Check the two ids** before the first apply: `aws lightsail get-blueprints` should list
  `ubuntu_24_04`, and `aws lightsail get-bundles` should list `micro_3_0`. Both are variables.
- **Updating the site.** The first-boot script only runs once. To update, connect to the instance
  and run `sudo /home/dealersleft/app/deploy/install.sh <domain> <repo url>` again (SSH needs your
  address in `ssh_cidrs`). That keeps the recorded results. Changing `domain`, `repo_url` or
  `tip_url` here after the first apply does nothing to the running instance (on purpose: see the
  next point); change them in `/etc/dealersleft.env` on the instance instead.
- **The recorded results live on the instance's disk** (`/var/lib/dealersleft/results.jsonl`). They
  survive code updates and restarts. They do not survive the instance being destroyed, so the
  instance is set never to be replaced just because the first-boot script's inputs changed
  (`ignore_changes = [user_data]`). Anything that does replace or destroy it (`terraform destroy`,
  `terraform taint`, a new `bundle_id` or `blueprint_id`) loses them unless you have a copy: copy
  the file off first, or set `daily_snapshot_time = "04:00"` for an automatic daily snapshot
  (snapshot storage is charged for; check the price).
- **The tip link.** Set `tip_url` here before the first apply, or later edit `TIP_URL` in
  `/etc/dealersleft.env` on the instance and `sudo systemctl restart dealersleft`.
- **State.** Terraform's state file is kept on this machine (`terraform.tfstate`, not committed).
  Keep it: it is how Terraform knows what it created. `terraform destroy` removes everything.
- **If the first boot fails**, the reason is in `/var/log/dealersleft-bootstrap.log` on the instance.
