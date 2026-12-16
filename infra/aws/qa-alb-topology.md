# AWS QA Application Load Balancer (ALB) & Target Group Topology

- **Ticket:** GPWP-92 (`[DEVOPS-25]`)
- **Environment:** QA (`qa.espacio.app`)

## 1. QA Load Balancing Scope (No HA Overhead)
In QA (Sprint 4), traffic routes **directly** through the **AWS Application Load Balancer (ALB)** over HTTP to the EC2 backend (`:8080`) **without** `apps/api-gateway` (reserved for future microservice decomposition), Multi-AZ redundancy, database failover, or Auto-Scaling Groups (which are reserved for Sprint 5 / PROD HA):

```text
Frontends (S3 static build with VITE_API_GATEWAY_URL)
        │  HTTP (:8080 in QA, :80 in PROD fallback)
        ▼
AWS Application Load Balancer (espacio-qa-alb, HTTP Listener)
        │
        ▼
Target Group (espacio-qa-tg, HTTP:8080, Round-Robin)
        │
        ▼
EC2 QA Instance (backend Spring Boot monolith :8080)
  ├── MySQL 8.4 (internal :3306)
  ├── MongoDB 7.0 (internal :27017)
  └── Redis 7.2 (internal :6379)
```

> **Note (`GPWP-171` / `GPWP-173`):** Cloudflare TLS Strict / WAF (`qa.espacio.app`) is scheduled for Sprint 5. In Sprint 4, `VITE_API_GATEWAY_URL` targets the ALB HTTP endpoint directly, and `KEYCLOAK_JWKS_URI` is injected via `.env` into `backend`.

## 2. Target Group Health Check Configuration
- **Protocol / Port:** `HTTP` on traffic port `8080`
- **Health Check Path:** `/actuator/health`
- **Success Codes:** `200`
- **Interval:** `15s` | **Timeout:** `5s`
- **Healthy Threshold:** `2` | **Unhealthy Threshold:** `3`
- **QA Exclusions (Intentional):** Single-AZ deployment, no RDS Multi-AZ failover, no Auto-Scaling Group.
