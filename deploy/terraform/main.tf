# Dealer's Left on AWS: one small Lightsail instance with a fixed address, a firewall that lets in
# web traffic only, and (optionally) the DNS records. Caddy on the instance handles HTTPS.

locals {
  name = "dealersleft"
}

# Your own SSH public key, if you gave one (see ssh_public_key_path).
resource "aws_lightsail_key_pair" "owner" {
  count      = var.ssh_public_key_path == "" ? 0 : 1
  name       = "${local.name}-owner"
  public_key = trimspace(file(pathexpand(var.ssh_public_key_path)))
}

resource "aws_lightsail_instance" "app" {
  name              = local.name
  availability_zone = "${var.region}a"
  blueprint_id      = var.blueprint_id
  bundle_id         = var.bundle_id
  key_pair_name     = var.ssh_public_key_path == "" ? var.key_pair_name : aws_lightsail_key_pair.owner[0].name

  # IPv4 only: one address to point the domain at, and one firewall to reason about.
  ip_address_type = "ipv4"

  # Runs once, as root, the first time the instance starts.
  user_data = templatefile("${path.module}/bootstrap.sh.tftpl", {
    domain   = var.domain
    repo_url = var.repo_url
    tip_url  = var.tip_url
  })

  # Optional daily snapshot of the whole disk, which includes the recorded results.
  dynamic "add_on" {
    for_each = var.daily_snapshot_time == "" ? [] : [1]

    content {
      type          = "AutoSnapshot"
      snapshot_time = var.daily_snapshot_time
      status        = "Enabled"
    }
  }

  # The recorded results live on this instance's disk (/var/lib/dealersleft), so the instance must
  # not be replaced as a side effect. Without this, changing domain, repo_url or tip_url would
  # change user_data, and Terraform would destroy the instance and build a new, empty one.
  # After the first start, change those settings on the instance itself (/etc/dealersleft.env).
  lifecycle {
    ignore_changes = [user_data, key_pair_name]
  }
}

# A fixed public address, so the DNS record survives the instance being replaced.
resource "aws_lightsail_static_ip" "app" {
  name = "${local.name}-ip"
}

resource "aws_lightsail_static_ip_attachment" "app" {
  static_ip_name = aws_lightsail_static_ip.app.name
  instance_name  = aws_lightsail_instance.app.name
}

# The firewall. Every port not listed here is closed.
resource "aws_lightsail_instance_public_ports" "app" {
  instance_name = aws_lightsail_instance.app.name

  port_info {
    protocol  = "tcp"
    from_port = 80
    to_port   = 80
    cidrs     = ["0.0.0.0/0"]
  }

  port_info {
    protocol  = "tcp"
    from_port = 443
    to_port   = 443
    cidrs     = ["0.0.0.0/0"]
  }

  # HTTP/3 runs over UDP. Caddy offers it by default; without this it is offered and never reached.
  port_info {
    protocol  = "udp"
    from_port = 443
    to_port   = 443
    cidrs     = ["0.0.0.0/0"]
  }

  # SSH only for the addresses named in ssh_cidrs (plus Lightsail's own browser terminal).
  # With none named, the port is not opened at all.
  dynamic "port_info" {
    for_each = length(var.ssh_cidrs) > 0 ? [1] : []

    content {
      protocol          = "tcp"
      from_port         = 22
      to_port           = 22
      cidrs             = var.ssh_cidrs
      cidr_list_aliases = ["lightsail-connect"]
    }
  }
}

# ---------- DNS (optional) ----------

resource "aws_route53_zone" "site" {
  count = var.manage_dns && var.create_zone ? 1 : 0
  name  = var.domain
}

data "aws_route53_zone" "site" {
  count = var.manage_dns && !var.create_zone ? 1 : 0
  name  = var.domain
}

locals {
  zone_id = !var.manage_dns ? null : (var.create_zone ? aws_route53_zone.site[0].zone_id : data.aws_route53_zone.site[0].zone_id)
}

resource "aws_route53_record" "apex" {
  count   = var.manage_dns ? 1 : 0
  zone_id = local.zone_id
  name    = var.domain
  type    = "A"
  ttl     = 300
  records = [aws_lightsail_static_ip.app.ip_address]
}

# Who may issue a certificate for the name: Let's Encrypt, which Caddy uses, and ZeroSSL (run by
# Sectigo), which Caddy falls back to. Any other authority asked for one must refuse. No wildcards.
resource "aws_route53_record" "caa" {
  count   = var.manage_dns ? 1 : 0
  zone_id = local.zone_id
  name    = var.domain
  type    = "CAA"
  ttl     = 300
  records = ["0 issue \"letsencrypt.org\"", "0 issue \"sectigo.com\"", "0 issuewild \";\""]
}

resource "aws_route53_record" "www" {
  count   = var.manage_dns ? 1 : 0
  zone_id = local.zone_id
  name    = "www.${var.domain}"
  type    = "A"
  ttl     = 300
  records = [aws_lightsail_static_ip.app.ip_address]
}
