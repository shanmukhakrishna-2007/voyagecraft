# VoyageCraft Cloud Infrastructure (Terraform & AWS)

This directory contains production-ready Infrastructure as Code (IaC) written in HashiCorp Terraform to provision the complete cloud environment for **VoyageCraft** on Amazon Web Services (AWS).

---

## Architecture Overview

```
                                      AWS Cloud (VPC 10.0.0.0/16)
                                   ┌──────────────────────────────────────────────┐
                                   │  Public Subnet (10.0.1.0/24)                │
                                   │                                              │
Internet ──> Internet Gateway ────>│  EC2 (t3.medium, Ubuntu 22.04 LTS)          │
              (HTTP/HTTPS/SSH)     │    ├── Docker Engine & Docker Compose        │
                                   │    ├── Caddy Reverse Proxy (:80 / :443)      │
                                   │    │     ├── /api/*  -> API Gateway (:8080) │
                                   │    │     └── /*      -> Frontend SPA (:80)   │
                                   │    ├── Spring Boot Microservices             │
                                   │    │     ├── Eureka Server (:8761)           │
                                   │    │     ├── Auth Service (:8081)            │
                                   │    │     ├── Inventory Service (:8082)       │
                                   │    │     ├── Booking Service (:8084)         │
                                   │    │     └── Payment Service (:8085)         │
                                   │    └── PostgreSQL Multi-DB Container (:5432) │
                                   └──────────────────────────────────────────────┘
```

---

## Provisioned Resources

1. **VPC & Subnets**: Dedicated VPC (`10.0.0.0/16`), Internet Gateway, public routing table, and public subnet (`10.0.1.0/24`).
2. **Security Group**:
   - `22/tcp`: SSH Administration
   - `80/tcp`: HTTP Web Application (Caddy reverse proxy)
   - `443/tcp`: HTTPS TLS Traffic
   - `8080/tcp`: Direct Spring Cloud API Gateway access
   - `Egress (all)`: Outbound internet connectivity for updates and dependencies
3. **Compute**: EC2 `t3.medium` instance running official Canonical Ubuntu 22.04 LTS (Jammy Jellyfish), 30 GB gp3 SSD storage.
4. **Automated Provisioning (`user_data`)**: Automatically installs Docker Engine, Containerd, and Docker Compose plugin.

---

## Quickstart Deployment Guide

### Prerequisites
- [Terraform CLI](https://developer.hashicorp.com/terraform/downloads) (>= 1.5.0)
- AWS CLI configured with valid deployment credentials (`aws configure`)
- An existing AWS EC2 Key Pair (default: `voyagecraft-key`) in the target region

### 1. Initialize Terraform
```bash
cd infra/terraform
terraform init
```

### 2. Plan the Infrastructure
```bash
terraform plan -out=tfplan
```

### 3. Deploy to AWS
```bash
terraform apply tfplan
```

### 4. Deploying VoyageCraft Services via Docker Compose
Once the EC2 instance is created, connect and launch the application stack:

```bash
# Obtain EC2 IP from Terraform outputs
export EC2_IP=$(terraform output -raw ec2_public_ip)

# SSH into the server
ssh -i ~/.ssh/voyagecraft-key.pem ubuntu@$EC2_IP

# Clone repository and deploy stack
git clone https://github.com/your-org/VoyageCraft.git
cd VoyageCraft
docker compose up -d --build
```

### 5. Accessing the Application
- **Web Application**: `http://<ec2-public-ip>`
- **API Gateway**: `http://<ec2-public-ip>:8080`
- **Eureka Dashboard**: `http://<ec2-public-ip>:8761`

### 6. Teardown
```bash
terraform destroy -auto-approve
```
