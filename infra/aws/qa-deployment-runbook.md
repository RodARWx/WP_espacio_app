# AWS QA Deployment & Automated Backup Runbook (`GPWP-102`)

- **Ticket:** GPWP-102 (`[OPS-11]`)
- **Environment:** QA (`qa` branch → `qa.espacio.app`)

## 1. AWS EC2 + ALB Setup
1. Provision an Ubuntu 24.04 EC2 instance (`t3.medium` or `t3.small`) with Docker + Docker Compose v2 installed and clone `WP_espacio_app` to `/opt/espacio`.
2. Create an **AWS Application Load Balancer** (`espacio-qa-alb`) with a Target Group (`espacio-qa-tg`) forwarding HTTP `:8080` to the EC2 instance and health check path `/actuator/health` (HTTP `200`).
3. Configure GitHub Repository Secrets (`Settings → Secrets and variables → Actions`):
   - `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`
   - `QA_EC2_HOST`, `QA_EC2_USER`, `QA_EC2_SSH_KEY`

## 2. Automated DB Backup Schedule & Restore Verification
Install the nightly cron job on the QA EC2 host (`crontab -e`):
```cron
0 2 * * * /opt/espacio/infra/aws/scripts/backup-qa-dbs.sh >> /var/log/espacio-backup.log 2>&1
```
Verify restore integrity:
```bash
./infra/aws/scripts/restore-qa-dbs.sh /var/backups/espacio-qa/mysql-<ts>.sql.gz /var/backups/espacio-qa/mongo-<ts>.archive.gz
```
