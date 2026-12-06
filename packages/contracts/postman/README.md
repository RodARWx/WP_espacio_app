# ESPACIO Shared Postman Workspace Artifacts (`GPWP-76` / `BE-16`)

Generated directly from the validated `BE-15` OpenAPI 3.0.3 contract (`espacio-openapi-v2.yaml`).

## Files
- `espacio-phase2.postman_collection.json`: Postman v2.1.0 collection covering Health (`GET /actuator/health`), Catalog, `INV-01`, `INV-02`, `INV-03` (`lockTtlMinutes: 10`), and Stripe Checkout / Webhook / 100% Refund / Invoice PDF — every request includes a description and example success + English RFC 7807 error responses.
- `LOCAL.postman_environment.json`: Local environment (`http://localhost:8080`).
- `QA.postman_environment.json`: QA environment (`https://api.qa.espacio.app`).
- `PROD.postman_environment.json`: Production environment (`https://api.espacio.app`).

## Publish to Shared Postman Workspace
1. Open Postman and create/select the team workspace **ESPACIO — Phase 2 API**.
2. Import `espacio-phase2.postman_collection.json`, `LOCAL.postman_environment.json`, `QA.postman_environment.json`, and `PROD.postman_environment.json`.
3. Invite the Product Owner and all 5 team members as workspace collaborators.
4. Paste the public/shared Postman Workspace URL into the root `README.md`.
