terraform {
  required_version = ">= 1.5"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 5.0"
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
