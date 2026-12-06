variable "domain" {
  description = "The site's domain, without www, e.g. example.com."
  type        = string

  validation {
    condition     = can(regex("^([a-z0-9]([a-z0-9-]*[a-z0-9])?\\.)+[a-z]{2,}$", var.domain))
    error_message = "Give the bare domain in lower case, e.g. example.com."
  }
}

variable "repo_url" {
  description = "Where the instance clones the app from. It must be readable without a password (a public repository)."
  type        = string

  validation {
    condition     = can(regex("^https://[A-Za-z0-9._~/-]+$", var.repo_url))
    error_message = "Give an https clone address, e.g. https://github.com/you/dealersleft.git."
  }
}

variable "region" {
  description = "AWS region. eu-west-2 is London."
  type        = string
  default     = "eu-west-2"
}

variable "bundle_id" {
  description = "Lightsail plan. micro_3_0 is 1 GB of memory with a public IPv4 address (nano_3_0, 512 MB, is the smallest). Changing it after the first apply replaces the instance. List them with: aws lightsail get-bundles"
  type        = string
  default     = "micro_3_0"
}

variable "blueprint_id" {
  description = "Operating system image. Check the id with: aws lightsail get-blueprints"
  type        = string
  default     = "ubuntu_24_04"
}

variable "manage_dns" {
  description = "Create the DNS records in Route 53. Set to false to point the domain at the address yourself."
  type        = bool
  default     = true
}

variable "create_zone" {
  description = "Create the Route 53 hosted zone. Set to false if it already exists (a domain registered through Route 53 gets one automatically)."
  type        = bool
  default     = true
}

variable "ssh_cidrs" {
  description = "Addresses allowed to reach SSH (port 22), e.g. [\"203.0.113.4/32\"]. Empty keeps the port closed to everyone."
  type        = list(string)
  default     = []
}

variable "key_pair_name" {
  description = "Lightsail key pair for SSH. Leave unset to use the account's default key for the region."
  type        = string
  default     = null
}

variable "tip_url" {
  description = "The Buy Me a Coffee link shown in the footer of the game list. Empty keeps the link hidden."
  type        = string
  default     = ""

  validation {
    condition     = var.tip_url == "" || can(regex("^https://[A-Za-z0-9._~/?=&%-]+$", var.tip_url))
    error_message = "Give an https address, or leave it empty."
  }
}

variable "daily_snapshot_time" {
  description = "Hour of the day (UTC, as HH:00) for an automatic daily snapshot of the instance, which backs up the recorded results. Empty for none. Snapshot storage is charged for."
  type        = string
  default     = ""

  validation {
    condition     = var.daily_snapshot_time == "" || can(regex("^([01][0-9]|2[0-3]):00$", var.daily_snapshot_time))
    error_message = "Use HH:00 in 24-hour time, for example 04:00, or leave it empty."
  }
}

variable "ssh_public_key_path" {
  description = "Path to your own SSH public key (for example ~/.ssh/id_ed25519.pub). If set, it is added to the instance so you can connect from the addresses in ssh_cidrs. Only the public half is read."
  type        = string
  default     = ""
}

variable "dnssec" {
  description = "Sign the zone's records (DNSSEC), so a resolver can tell a forged answer from a real one. Needs manage_dns. Creates a signing key in KMS, which costs about a dollar a month. Read the DNSSEC section of README.md before turning it on, and before ever turning it off."
  type        = bool
  default     = false
}

variable "dnssec_publish" {
  description = "Second step of DNSSEC: publish the key's fingerprint (the DS record) at the registrar, which is what makes resolvers start checking. Only for a domain registered with Route 53 in this account. Turn it on a day or more after dnssec, once the signed zone has been seen to work."
  type        = bool
  default     = false
}

variable "alert_email" {
  description = "Where warnings go: the spending budget, and the outside check of the site if uptime_check is on. Leave empty for neither. (The two Lightsail alarms are made by hand: see README.md.)"
  type        = string
  default     = ""
  sensitive   = true
}

variable "monthly_budget" {
  description = "A month's spending, in US dollars, that should not be passed without a warning. An email goes out when the month is forecast to pass it, and when four fifths of it has been spent."
  type        = number
  default     = 20
}

variable "uptime_check" {
  description = "Ask the site for /api/status over HTTPS once a minute, from a small function in the same region, and email alert_email when three minutes pass without a proper answer and again when it is back. Falls inside AWS's free allowances."
  type        = bool
  default     = false
}

