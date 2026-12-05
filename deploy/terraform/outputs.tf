output "address" {
  description = "The instance's fixed public address."
  value       = aws_lightsail_static_ip.app.ip_address
}

output "site" {
  description = "Where the site will answer once DNS points at the address and Caddy has its certificate."
  value       = "https://${var.domain}"
}

output "name_servers" {
  description = "If this created the hosted zone: set these as the domain's name servers at the registrar."
  value       = var.manage_dns && var.create_zone ? aws_route53_zone.site[0].name_servers : []
}
