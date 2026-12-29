# Inventario de Entornos, URLs y Puertos — Local, QA y PROD (`GPWP-170` / `S4-OPS-01`)

**Fecha:** 2026-12-15  
**Base verificada:** `origin/develop` (`infra/docker/docker-compose.local.yml`, `infra/aws/docker-compose.qa.yml`, `infra/aws/docker-compose.prod.yml`, `infra/keycloak/docker-compose.keycloak-qa.yml`, `infra/aws/qa-alb-topology.md`, `infra/cloudflare/README.md`, `.github/workflows/cd-qa-deploy.yml`, `.github/workflows/cd-prod-deploy.yml`).

---

## 1. Matriz Completa de Servicios, Puertos y URLs

| Servicio / Componente | Local (`docker-compose.local.yml`) | QA (`docker-compose.qa.yml` + AWS) | PROD (`docker-compose.prod.yml` + AWS) | Tráfico / Observaciones |
|---|---|---|---|---|
| **Frontend `shell` (S3)** | Vite dev server (local) | Bucket `QA_S3_SHELL_BUCKET` (sync en `cd-qa-deploy.yml`) | Bucket `PROD_S3_SHELL_BUCKET` (sync en `cd-prod-deploy.yml`) | Compilado con `VITE_API_GATEWAY_URL`. |
| **Frontend `shell` (EC2)** | N/A | Contenedor `espacio-qa-shell` (`80:8080`) | Contenedor `espacio-prod-shell` (`80:8080`) | Healthcheck local en EC2: `http://127.0.0.1:80/healthz`. |
| **Frontend `public-qr` (S3)** | Astro dev server (local) | Bucket `QA_S3_PUBLIC_QR_BUCKET` (sync en `cd-qa-deploy.yml`) | Bucket `PROD_S3_PUBLIC_QR_BUCKET` (sync en `cd-prod-deploy.yml`) | Despliegue estático en S3. |
| **Frontend `public-qr` (EC2)** | N/A | Contenedor `espacio-qa-public-qr` (`8083:8080`) | Contenedor `espacio-prod-public-qr` (`8083:8080`) | Expuesto en puerto `8083` del host EC2. |
| **AWS ALB** | Perfil `lb` opcional: `nginx-lb` (`8090:80`) → `gateway-replica-1` (`8081:80`), `gateway-replica-2` (`8082:80`) | Fallback `VITE_API_GATEWAY_URL`: `http://espacio-alb-qa-1139937850.us-east-1.elb.amazonaws.com:8080` (`:80` y `:8080`) | Fallback `VITE_API_GATEWAY_URL`: `http://espacio-alb-595386178.us-east-1.elb.amazonaws.com` (`:80`) | Target Group `espacio-qa-tg` apunta a `HTTP:8080` (`/actuator/health`). |
| **Cloudflare Edge** | N/A | Planificado `qa.espacio.app` (Sprint 5 TLS Strict / WAF) | Planificado `espacio.app`, `api.espacio.app` (Sprint 5 TLS Strict / WAF) | En Sprint 4 el tráfico API va por `http://` directo al ALB (`infra/cloudflare/README.md`). |
| **`api-gateway`** | No incluido en `docker-compose.local.yml` | No desplegado (ALB enruta directo a `backend:8080`) | No desplegado (ALB enruta directo a `backend:8080`) | Reservado para futura separación de microservicios (`GPWP-171`). |
| **Backend (`Spring Boot`)** | Puerto `8080` (perfil `local`, ejecutado fuera del compose) | Contenedor `espacio-qa-backend` (`8080:8080`, perfil `qa`) | Contenedor `espacio-prod-backend` (`8080:8080`, perfil `prod`) | Healthcheck en `http://127.0.0.1:8080/actuator/health`. Recibe `KEYCLOAK_JWKS_URI` vía `.env`. |
| **Keycloak (`26.0`)** | `espacio-keycloak` (`8443:8080`, `KC_DB=mysql`) | Servicio externo/dedicado (`docker-compose.keycloak-qa.yml` en `8443:8080`) | Servicio externo referenciado vía `KEYCLOAK_JWKS_URI` | No se levanta dentro de `docker-compose.{qa,prod}.yml` para ahorrar RAM en EC2 (`GPWP-171`). |
| **MySQL `8.4`** | `espacio-mysql` (`3306:3306`) | `espacio-qa-mysql` (solo red interna Docker `:3306`) | `espacio-prod-mysql` (solo red interna Docker `:3306`) | `SPRING_DATASOURCE_URL=jdbc:mysql://mysql:3306/${MYSQL_DATABASE}`. |
| **MongoDB `7.0`** | `espacio-mongodb` (`27017:27017`) | `espacio-qa-mongodb` (solo red interna Docker `:27017`) | `espacio-prod-mongodb` (solo red interna Docker `:27017`) | `SPRING_DATA_MONGODB_URI=mongodb://...@mongodb:27017/${MONGO_DATABASE}?authSource=admin`. |
| **Redis `7.2`** | `espacio-redis` (`6379:6379`) | `espacio-qa-redis` (solo red interna Docker `:6379`) | `espacio-prod-redis` (solo red interna Docker `:6379`) | `SPRING_DATA_REDIS_HOST=redis` (locks distribuidos). |
| **Qdrant `v1.12.1`** | `espacio-qdrant` (`6333:6333`, `6334:6334`) | **Retirado** en Sprint 4 (`GPWP-172`) | **Retirado** en Sprint 4 (`GPWP-172`) | Backend no lo consume aún; se ahorra RAM en EC2. |
| **n8n** | `espacio-n8n` (`5678:5678`) | No desplegado | No desplegado | Solo automatización local. |

---

## 2. Flujo de Tráfico Real vs. Documentado

### Local
```text
Developer Browser / Postman
  ├── Backend (Spring Boot :8080, perfil local)
  │     ├── MySQL      -> localhost:3306
  │     ├── MongoDB    -> localhost:27017
  │     └── Redis      -> localhost:6379
  ├── Keycloak         -> http://localhost:8443/realms/espacio-qa
  ├── n8n              -> http://localhost:5678
  └── Nginx LB (opc.)  -> http://localhost:8090 -> replicas :8081 / :8082
```

### QA y PROD (estado actual en workflows + compose)
```text
Usuario
  ├── Frontends estáticos -> S3 (QA_S3_* / PROD_S3_*)
  │     └── API calls (VITE_API_GATEWAY_URL)
  │           ├── QA:   http://espacio-alb-qa-1139937850.us-east-1.elb.amazonaws.com[:8080 | :80]
  │           └── PROD: http://espacio-alb-595386178.us-east-1.elb.amazonaws.com[:80]
  │                 └── EC2 Backend (:8080)
  │                       ├── mysql:3306   (red interna Docker)
  │                       ├── mongodb:27017 (red interna Docker)
  │                       └── redis:6379   (red interna Docker)
  └── EC2 Frontends (en paralelo a S3): shell (:80), public-qr (:8083)
```

---

## 3. Discrepancias Detectadas (Seguimiento en Sprint 4)

| ID | Discrepancia | Ticket de Resolución |
|---|---|---|
| **D-01** | `qa-alb-topology.md` referencia `api-gateway`, pero `docker-compose.{qa,prod}.yml` exponen `backend:8080` directo y `shell:80`. | `GPWP-171` (`S4-OPS-02`) — **Resuelto** |
| **D-02** | `cd-qa-deploy.yml` (`:8080`) y `cd-prod-deploy.yml` (`:80`) ahora apuntan a **ALBs separados**: QA (`espacio-alb-qa-1139937850.us-east-1.elb.amazonaws.com:8080`) y PROD (`espacio-alb-595386178.us-east-1.elb.amazonaws.com`). | `GPWP-171` (`S4-OPS-02`) — **Resuelto** (ALBs separados y `QA_API_GATEWAY_URL` actualizado) |
| **D-03** | `keycloak` existe en `local` y `docker-compose.keycloak-qa.yml`, pero no está incluido ni en `docker-compose.qa.yml` ni en `docker-compose.prod.yml`. | `GPWP-171` (`S4-OPS-02`) — **Resuelto** (`KEYCLOAK_JWKS_URI` inyectado en `backend`) |
| **D-04** | `qdrant` y `SENTRY_DSN` figuran en `docker-compose.{qa,prod}.yml` aunque el backend no los consume activamente. | `GPWP-172` (`S4-OPS-03`) — **Resuelto** (retirados de QA/PROD) |
| **D-05** | `infra/cloudflare/README.md` y `qa-alb-topology.md` asumen TLS Strict (`qa.espacio.app` / `espacio.app`), mientras los workflows operan sobre `http://` directo al ALB. | `GPWP-173` (`S4-OPS-04`) — **Resuelto** (flujo Sprint 4 HTTP vs Sprint 5 TLS aclarado) |
