# AWS QA Application Load Balancer (ALB) & Target Group Topology

- **Ticket:** GPWP-92 (`[DEVOPS-25]`)
- **Environment:** QA (`qa.espacio.app`)

## 1. QA Load Balancing Scope (No HA Overhead)
In QA, traffic is distributed via an **AWS Application Load Balancer (ALB)** to validate real-world routing and health checks **without** Multi-AZ redundancy, database failover, or Auto-Scaling Groups (which are reserved for PROD):

```text
Cloudflare (TLS Strict / WAF)
        │
        ▼
AWS Application Load Balancer (espacio-qa-alb, HTTP/HTTPS Listener)
        │
        ▼
Target Group (espacio-qa-tg, HTTP:8080, Round-Robin)
   ├── Target 1: EC2 QA Instance (api-gateway / backend replica 1)
   └── Target 2: EC2 QA Instance (api-gateway / backend replica 2)
```

## 2. Target Group Health Check Configuration
- **Protocol / Port:** `HTTP` on traffic port `8080`
- **Health Check Path:** `/actuator/health`
- **Success Codes:** `200`
- **Interval:** `15s` | **Timeout:** `5s`
- **Healthy Threshold:** `2` | **Unhealthy Threshold:** `3`
- **QA Exclusions (Intentional):** Single-AZ deployment, no RDS Multi-AZ failover, no Auto-Scaling Group.
