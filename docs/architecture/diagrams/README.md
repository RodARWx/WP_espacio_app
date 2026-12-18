# Versioned Architecture Diagrams

- **Owner Role:** Architecture
- **Tech Stack:** SVG + HiDPI PNG
- **Workspace Dependencies:** None
- **Related Jira Tickets:** `GPWP-36..42`, `GPWP-134`

## Responsibility
Source diagrams mirrored in Confluence (`03. Software Architecture & Diagrams` and `04. Database Design & ADRs`): C4 L1/L2 v2, Mono Repo, Microfrontends, RAG Pipeline, Dual Architecture, and OWASP Defense-in-Depth.

## GPWP-134 (High-Level Architecture)
Complementa `arch-09` (C4 L1/L2 v2) **sin reemplazarlo**. No invade GPWP-133 (infraestructura detallada: VPC/Subnets/AZ/SG) ni GPWP-135 (bajo nivel: clases/secuencias).

- `arch-14a-high-level-platforms-deployment.png` (Mermaid source): **Vista de Plataformas y Despliegue (alto nivel)**. Muestra flujo DevOps (`GitHub -> GitHub Actions -> Docker Hub/S3/EC2`) y flujo de ejecución en AWS `us-east-1` (clientes web -> S3 static hosting; todos los clientes -> ALB QA `:8080`/PROD `:80` -> EC2 QA/PROD con 7 contenedores Docker dentro de cada instancia + Keycloak IAM para validación JWT).
- `arch-14b-high-level-software-layers.png` (Mermaid source): **Vista Lógica de Software en 3 capas (F/B/D)**. Sin cajas AWS/servidores; muestra Clientes -> `HTTP/REST /api/v1/* + JWT` -> Frontend (Shell+MF, MVVM+Hexagonal, Zod+RHF, Zustand+TanStack Query offline-first) -> Backend (API Gateway, Java 21/Spring Boot 3, DDD+Hexagonal, Spring Security JWT/RBAC, reglas de catálogo/scheduling lock Redis 10 min/auditoría+soft-delete) -> Datos (MySQL, Redis, MongoDB, Qdrant).
