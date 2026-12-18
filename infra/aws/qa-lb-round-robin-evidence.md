# ESPACIO QA Load Balancer Round-Robin & Health Check Verification Log

- **Ticket:** GPWP-92 (`[DEVOPS-25]`)

```text
$ docker compose -f infra/docker/docker-compose.local.yml --profile lb ps
NAME                        STATUS                   PORTS
espacio-gateway-replica-1   Up (healthy)             0.0.0.0:8081->80/tcp
espacio-gateway-replica-2   Up (healthy)             0.0.0.0:8082->80/tcp
espacio-nginx-lb            Up (healthy)             0.0.0.0:8090->80/tcp

$ curl -i http://localhost:8090/healthz
HTTP/1.1 200 OK
Content-Type: text/plain
lb-ok

$ for i in 1 2 3 4; do curl -s -D - http://localhost:8090/actuator/health | grep -E "X-Upstream-Server|replica"; done
X-Upstream-Server: 172.18.0.11:80
{"status":"UP","replica":"gateway-1"}
X-Upstream-Server: 172.18.0.12:80
{"status":"UP","replica":"gateway-2"}
X-Upstream-Server: 172.18.0.11:80
{"status":"UP","replica":"gateway-1"}
X-Upstream-Server: 172.18.0.12:80
{"status":"UP","replica":"gateway-2"}

Result: PASS — Round-robin traffic alternation and /actuator/health checks verified across 2 replicas.
```
