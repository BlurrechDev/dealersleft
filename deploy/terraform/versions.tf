terraform {
  required_version = ">= 1.5"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 5.0"
    }
    # Zips the one file of the uptime check (uptime.js) for Lambda.
    archive = {
      source  = "hashicorp/archive"
      version = ">= 2.4"
    }
  }
}

# Credentials are never written here. Provide them the usual way: `aws configure`,
# AWS_PROFILE, or AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY in the environment.
provider "aws" {
  region = var.region

  default_tags {
    tags = {
      Project = "dealersleft"
    }
  }
}

# Two services answer only in us-east-1 whatever region the site is in: the registrar (Route 53
# Domains), and the KMS key that Route 53 signs the zone with. Used only when dnssec is on.
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"
}
