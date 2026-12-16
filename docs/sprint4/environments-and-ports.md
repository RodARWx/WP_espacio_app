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
| **AWS ALB** | Perfil `lb` opcional: `nginx-lb` (`8090:80`) → `gateway-replica-1` (`8081:80`), `gateway-replica-2` (`8082:80`) | Fallback `VITE_API_GATEWAY_URL`: `http://espacio-alb-1496199032.us-east-1.elb.amazonaws.com:8080` | Fallback `VITE_API_GATEWAY_URL`: `http://espacio-alb-1496199032.us-east-1.elb.amazonaws.com` (`:80`) | Target Group `espacio-qa-tg` apunta a `HTTP:8080` (`/actuator/health`). |
| **Cloudflare Edge** | N/A | Documentado como `qa.espacio.app` (TLS Strict / WAF) | Documentado como `espacio.app`, `api.espacio.app` (TLS Strict / WAF) | **Discrepancia:** workflows aún apuntan por `http://` directo al ALB. |
| **`api-gateway`** | No incluido en `docker-compose.local.yml` | **No presente** en `docker-compose.qa.yml` | **No presente** en `docker-compose.prod.yml` | **Discrepancia:** `qa-alb-topology.md` lo menciona, pero el tráfico va directo a `backend:8080`. |
| **Backend (`Spring Boot`)** | Puerto `8080` (perfil `local`, ejecutado fuera del compose) | Contenedor `espacio-qa-backend` (`8080:8080`, perfil `qa`) | Contenedor `espacio-prod-backend` (`8080:8080`, perfil `prod`) | Healthcheck en `http://127.0.0.1:8080/actuator/health`. |
| **Keycloak (`26.0`)** | `espacio-keycloak` (`8443:8080`, `KC_DB=mysql`) | **No incluido** en `docker-compose.qa.yml` (compose separado `docker-compose.keycloak-qa.yml` en `8443:8080`) | **No incluido** en `docker-compose.prod.yml` | **Discrepancia:** falta unificar ubicación y URL pública de Keycloak en QA/PROD. |
| **MySQL `8.4`** | `espacio-mysql` (`3306:3306`) | `espacio-qa-mysql` (solo red interna Docker `:3306`) | `espacio-prod-mysql` (solo red interna Docker `:3306`) | `SPRING_DATASOURCE_URL=jdbc:mysql://mysql:3306/${MYSQL_DATABASE}`. |
| **MongoDB `7.0`** | `espacio-mongodb` (`27017:27017`) | `espacio-qa-mongodb` (solo red interna Docker `:27017`) | `espacio-prod-mongodb` (solo red interna Docker `:27017`) | `SPRING_DATA_MONGODB_URI=mongodb://...@mongodb:27017/${MONGO_DATABASE}?authSource=admin`. |
| **Redis `7.2`** | `espacio-redis` (`6379:6379`) | `espacio-qa-redis` (solo red interna Docker `:6379`) | `espacio-prod-redis` (solo red interna Docker `:6379`) | `SPRING_DATA_REDIS_HOST=redis` (locks distribuidos). |
| **Qdrant `v1.12.1`** | `espacio-qdrant` (`6333:6333`, `6334:6334`) | `espacio-qa-qdrant` (interno `:6333`, `depends_on` en `backend`) | `espacio-prod-qdrant` (interno `:6333`, `depends_on` en `backend`) | **Servicio fantasma:** `backend` no lo consume actualmente. |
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
  │           └── http://espacio-alb-1496199032.us-east-1.elb.amazonaws.com[:8080 | :80]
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
| **D-01** | `qa-alb-topology.md` referencia `api-gateway`, pero `docker-compose.{qa,prod}.yml` exponen `backend:8080` directo y `shell:80`. | `GPWP-171` (`S4-OPS-02`) |
| **D-02** | `cd-qa-deploy.yml` (`:8080`) y `cd-prod-deploy.yml` (`:80`) usan como fallback el **mismo DNS de ALB** (`espacio-alb-1496199032.us-east-1.elb.amazonaws.com`). | `GPWP-171` (`S4-OPS-02`) |
| **D-03** | `keycloak` existe en `local` y `docker-compose.keycloak-qa.yml`, pero no está incluido ni en `docker-compose.qa.yml` ni en `docker-compose.prod.yml`. | `GPWP-171` (`S4-OPS-02`) |
| **D-04** | `qdrant` y `SENTRY_DSN` figuran en `docker-compose.{qa,prod}.yml` aunque el backend no los consume activamente. | `GPWP-172` (`S4-OPS-03`) |
| **D-05** | `infra/cloudflare/README.md` y `qa-alb-topology.md` asumen TLS Strict (`qa.espacio.app` / `espacio.app`), mientras los workflows operan sobre `http://` directo al ALB. | `GPWP-173` (`S4-OPS-04`) |
