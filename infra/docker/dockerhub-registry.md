# DockerHub Registry & Tag Isolation Policy (QA vs. PROD)

- **Ticket:** GPWP-84 (`[DEVOPS-19]`)
- **DockerHub Namespace:** `sebas11221`

## 1. Environment-Separated Repositories

To prevent QA test builds from overwriting production images, each deployable service uses independent QA (`espacioapp-qa-*`) and PROD (`espacioapp-prod-*`) repositories:

| Service | QA Repository | PROD Repository |
| :--- | :--- | :--- |
| **Backend (`apps/backend`)** | `sebas11221/espacioapp-qa-backend` | `sebas11221/espacioapp-prod-backend` |
| **API Gateway (`apps/api-gateway`)** | `sebas11221/espacioapp-qa-api-gateway` | `sebas11221/espacioapp-prod-api-gateway` |
| **Frontend Shell (`apps/shell`)** | `sebas11221/espacioapp-qa-shell` | `sebas11221/espacioapp-prod-shell` |
| **Astro Public QR (`apps/public-qr`)** | `sebas11221/espacioapp-qa-public-qr` | `sebas11221/espacioapp-prod-public-qr` |

## 2. Tagging & Overwrite Protection Rules

- **QA (`qa` branch):** Publishes tags `qa-<short-sha>` and `qa-latest` exclusively to `espacioapp-qa-*` repositories.
- **PROD (`main` branch / release tags):** Publishes immutable semantic version tags `prod-vX.Y.Z` (and `prod-latest`) exclusively to `espacioapp-prod-*` repositories.
- **Isolation Guarantee:** QA workflows have no push target pointing to `espacioapp-prod-*`, ensuring QA tags can never overwrite PROD tags.

## 3. CI/CD Credentials (GitHub Actions Secrets)

No access tokens or passwords are stored in this repository. GitHub Actions authenticates to DockerHub exclusively via encrypted repository secrets:
- `DOCKERHUB_USERNAME` (DockerHub account username, e.g., `sebas11221`)
- `DOCKERHUB_TOKEN` (encrypted DockerHub Personal Access Token)
