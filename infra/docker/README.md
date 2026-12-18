# Docker & Multi-Service Compose Stacks

- **Owner Role:** DevOps / SRE
- **Tech Stack:** Docker Multi-Stage + Docker Compose + DockerHub
- **Workspace Dependencies:** `apps/*`
- **Related Jira Tickets:** `GPWP-27, GPWP-59, GPWP-88`

## Responsibility
Production/QA Dockerfiles and compose manifests orchestrating Spring Boot, API Gateway, Keycloak, MySQL 8.4, MongoDB, Redis, Qdrant Vector DB, n8n, Strapi, and Nginx.

## Local Stack Validation & 5-Service Smoke Check (`GPWP-88`)

1. Copy the placeholder environment template:
   ```bash
   cp infra/docker/.env.example infra/docker/.env
   ```
2. Validate the Compose syntax:
   ```bash
   docker compose -f infra/docker/docker-compose.local.yml --env-file infra/docker/.env config -q
   ```
3. Start the 5 core services (`mysql`, `mongodb`, `redis`, `qdrant`, `keycloak`) and verify healthchecks:
   ```bash
   docker compose -f infra/docker/docker-compose.local.yml --env-file infra/docker/.env up -d mysql mongodb redis qdrant keycloak
   docker compose -f infra/docker/docker-compose.local.yml ps
   ```
   - **MySQL 8.4:** `docker exec espacio-mysql mysqladmin ping -h localhost`
   - **MongoDB 7.0:** `docker exec espacio-mongodb mongosh --quiet --eval "db.adminCommand('ping')"`
   - **Redis 7.2:** `docker exec espacio-redis redis-cli -a "$REDIS_PASSWORD" ping`
   - **Qdrant:** `curl -sf http://localhost:6333/readyz`
   - **Keycloak 26:** `curl -sf http://localhost:8443/realms/master/.well-known/openid-configuration`
