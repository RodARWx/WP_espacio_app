# S5-SM-03 — Final Production Demo Script & Presentation Deck Plan (`GPWP-180`)

**Project:** ESPACIO (`RodARWx/WP_espacio_app`)  
**Jira:** `GPWP-180` (`[S5-SM-03]`)  
**Owner:** Rodrigo Sango (Scrum Master — Sprint 5)  
**Target Defense Date:** 2026-12-24  
**Style Reference:** `slides_style_guide.md` (`Universidad Central del Ecuador`, light projector theme)

---

## 1. Pre-Demo Checklist (T-30 min)

- [ ] Confirm **PROD** and **QA** endpoints respond (`GET /actuator/health` -> `200 UP`).
- [ ] Confirm **Swagger UI** is reachable in QA and **blocked/protected** in PROD (`401`/`403`).
- [ ] Confirm **Keycloak** test user credentials and roles (`TENANT` / `HOST` / `ADMIN`) work in PROD.
- [ ] Confirm at least one active property with a valid QR code exists in **MySQL** (`espacio-prod-mysql`).
- [ ] Open browser tabs:
  1. PROD `shell` frontend (S3 / Cloudflare) + DevTools (`Network` & `Application` tabs)
  2. PROD `public-qr` Astro page (`/p/{code}`)
  3. GitHub `RodARWx/WP_espacio_app` (Actions + `main` release tag)
  4. Sentry / Site24x7 dashboard & n8n workflow execution log
  5. Postman (PROD environment) as fallback / API proof

---

## 2. Live Production Demo Script (10–12 min)

| Step | Time | Role / Speaker | Live Action & Expected Result |
| :---: | :---: | :--- | :--- |
| **1. Intro & Scope** | 0:00–1:30 | **Scrum Master / BA** | Present ESPACIO problem statement, Sprint 5 release summary (`main`), and 26-requirement traceability highlights. |
| **2. Public QR (Astro)** | 1:30–3:00 | **Frontend / UX** | Open Astro `public-qr` (`/p/{code}`) -> renders live property data from MySQL (`200 OK`) and handles unknown code (`404`). |
| **3. Auth & Microfrontends** | 3:00–4:30 | **Frontend** | Sign in via Keycloak OIDC PKCE in `AuthSessionBar` -> load `mf-catalog` inside `apps/shell` via Module Federation. |
| **4. Visit Scheduling + Offline Sync** | 4:30–6:30 | **Frontend / QA** | Submit visit form (Zod + RHF validation). Toggle DevTools **Offline** -> submit mutation (queued in TanStack Query) -> toggle **Online** -> auto-syncs (`201 Created`). |
| **5. Redis Lock & Persistence** | 6:30–8:00 | **Backend / DB** | Attempt duplicate booking on same slot -> **409 Conflict** (Redis 10-min `SET NX EX 600` lock). Show persisted row in MySQL and audit event in MongoDB. |
| **6. Stripe & n8n Webhook** | 8:00–9:30 | **Backend / DevOps** | Trigger Stripe Test Mode checkout + webhook -> show n8n notification workflow execution. |
| **7. Security, CI/CD & Observability** | 9:30–11:00 | **DevOps / Architecture** | Show `qa -> main` GitHub Actions pipeline, OWASP gate, PROD Swagger protection, and Sentry / Site24x7 health. |
| **8. Multi-Platform & Q&A** | 11:00–12:00 | **All / SM** | Brief showcase of Mobile (`.apk`) / Desktop (`.exe`) wrappers and open floor for Q&A. |

---

## 3. Presentation Deck Structure (`slides_style_guide.md`)

- **Format:** 16:9 (`720 × 405 pt`), Font: `Inter`, Light Projector Palette (`#FFFFFF` bg, `#F5F7FA` cards, `#17324D` titles/top bar, `#20A69A` primary accent, `#E67E22` secondary accent).
- **Mandatory Elements:** `Universidad Central del Ecuador` + `sellos-uce.jpg` on cover, max 2–4 cards per slide, English **Speaker Notes** on every slide.

| Slide | Title | Role Badge | Key Visual / Content (2–4 Cards Max) |
| :---: | :--- | :--- | :--- |
| **1** | **ESPACIO — Final Production Release** | Cover | `Universidad Central del Ecuador`, `sellos-uce.jpg`, Sprint 5 / Dec 24, team & repo link |
| **2** | **Business Problem & Scope Matrix** | `BA / SM` | Real estate visit scheduling pain points + In-Scope vs. Out-of-Scope summary |
| **3** | **High-Level & Software Architecture** | `Architecture` | `gpwp-183-final-runtime-architecture.{html,svg}` (Cloudflare/S3/ALB/EC2 HA) & `arch-11` (Hexagonal + MVVM) |
| **4** | **Frontend: Microfrontends, Astro & Offline** | `Frontend / UX` | `shell` + `mf-catalog`, `@espacio/ui`, Astro `public-qr`, Zod/RHF + TanStack Query |
| **5** | **Backend, Security & Persistence** | `Backend` | Spring Boot Hexagonal, Keycloak 26.0 JWT/RBAC, 4 active DBs (MySQL 8.4 + MongoDB 7.0 + Redis 7.2 + PostgreSQL 16), Stripe (`PR #102`) |
| **6** | **DevOps, CI/CD & Observability** | `DevOps / SRE` | `develop -> qa -> main` pipeline, OWASP gate, Docker, Sentry + Site24x7, n8n, **AWS QA/PROD account isolation recommendation** |
| **7** | **26-Requirement Compliance & QA** | `QA / SM` | Checklist coverage summary + live smoke test results (`SMK-10`..`SMK-15`) |
| **8** | **Live Production Demo & Q&A** | `Live Demo` | Demo flow roadmap + QR / PROD links + Q&A |
