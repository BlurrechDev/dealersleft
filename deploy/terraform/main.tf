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

  # Both kinds of address. Many phone networks are IPv6 first and reach an IPv4-only site through
  # the carrier's translator; with this they come straight in. The firewall below has a rule for each.
  ip_address_type = "dualstack"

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
    protocol   = "tcp"
    from_port  = 80
    to_port    = 80
    cidrs      = ["0.0.0.0/0"]
    ipv6_cidrs = ["::/0"]
  }

  port_info {
    protocol   = "tcp"
    from_port  = 443
    to_port    = 443
    cidrs      = ["0.0.0.0/0"]
    ipv6_cidrs = ["::/0"]
  }

  # HTTP/3 runs over UDP. Caddy offers it by default; without this it is offered and never reached.
  port_info {
    protocol   = "udp"
    from_port  = 443
    to_port    = 443
    cidrs      = ["0.0.0.0/0"]
    ipv6_cidrs = ["::/0"]
  }

  # SSH only for the addresses named in ssh_cidrs (plus Lightsail's own browser terminal).
  # With none named, the port is not opened at all. It has no IPv6 rule, so it is closed over IPv6.
  #
  # Changing anything in this block makes Terraform replace the whole set, which closes every port
  # for a moment. On a live site, make the change with `aws lightsail open-instance-public-ports`
  # first, then `terraform apply -refresh-only`: the plan should then show nothing to do.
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

# The same two names over IPv6. The address belongs to the instance: a rebuilt instance gets a new
# one, and these records follow it.
resource "aws_route53_record" "apex6" {
  count   = var.manage_dns ? 1 : 0
  zone_id = local.zone_id
  name    = var.domain
  type    = "AAAA"
  ttl     = 300
  records = [aws_lightsail_instance.app.ipv6_addresses[0]]
}

resource "aws_route53_record" "www6" {
  count   = var.manage_dns ? 1 : 0
  zone_id = local.zone_id
  name    = "www.${var.domain}"
  type    = "AAAA"
  ttl     = 300
  records = [aws_lightsail_instance.app.ipv6_addresses[0]]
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

# ---------- DNSSEC (optional, two steps) ----------
# Step one (dnssec): the zone is signed. Nothing checks the signatures yet, so nothing can break.
# Step two (dnssec_publish): the registrar publishes the key's fingerprint in .com, and from then on
# a checking resolver refuses any answer that is not signed by this key. After that the key must
# never be deleted or disabled while the fingerprint is published: the name would stop resolving
# for much of the internet, for as long as the fingerprint stays cached (a day or two).
# To undo: turn dnssec_publish off first, wait two days, and only then turn dnssec off.

locals {
  dnssec = var.manage_dns && var.dnssec
}

data "aws_caller_identity" "current" {}

resource "aws_kms_key" "dnssec" {
  count    = local.dnssec ? 1 : 0
  provider = aws.us_east_1

  description              = "Signs the DNS records of ${var.domain} (the DNSSEC key-signing key)"
  customer_master_key_spec = "ECC_NIST_P256"
  key_usage                = "SIGN_VERIFY"
  deletion_window_in_days  = 30

  # The account may manage the key; Route 53's signer may read its public half and sign with it.
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "TheAccountManagesTheKey"
        Effect    = "Allow"
        Principal = { AWS = "arn:aws:iam::${data.aws_caller_identity.current.account_id}:root" }
        Action    = "kms:*"
        Resource  = "*"
      },
      {
        Sid       = "Route53SignsWithIt"
        Effect    = "Allow"
        Principal = { Service = "dnssec-route53.amazonaws.com" }
        Action    = ["kms:DescribeKey", "kms:GetPublicKey", "kms:Sign"]
        Resource  = "*"
        Condition = {
          StringEquals = { "aws:SourceAccount" = data.aws_caller_identity.current.account_id }
          ArnLike      = { "aws:SourceArn" = "arn:aws:route53:::hostedzone/*" }
        }
      },
      {
        Sid       = "Route53MayCreateItsGrant"
        Effect    = "Allow"
        Principal = { Service = "dnssec-route53.amazonaws.com" }
        Action    = "kms:CreateGrant"
        Resource  = "*"
        Condition = { Bool = { "kms:GrantIsForAWSResource" = "true" } }
      },
    ]
  })
}

resource "aws_route53_key_signing_key" "site" {
  count                      = local.dnssec ? 1 : 0
  hosted_zone_id             = local.zone_id
  key_management_service_arn = aws_kms_key.dnssec[0].arn
  name                       = replace(var.domain, "/[^A-Za-z0-9]/", "_")
}

resource "aws_route53_hosted_zone_dnssec" "site" {
  count          = local.dnssec ? 1 : 0
  hosted_zone_id = aws_route53_key_signing_key.site[0].hosted_zone_id
}

resource "aws_route53domains_delegation_signer_record" "site" {
  count    = local.dnssec && var.dnssec_publish ? 1 : 0
  provider = aws.us_east_1

  domain_name = var.domain

  signing_attributes {
    algorithm  = aws_route53_key_signing_key.site[0].signing_algorithm_type
    flags      = aws_route53_key_signing_key.site[0].flag
    public_key = aws_route53_key_signing_key.site[0].public_key
  }

  depends_on = [aws_route53_hosted_zone_dnssec.site]
}
