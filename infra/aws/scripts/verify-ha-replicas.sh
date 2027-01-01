#!/usr/bin/env bash
set -euo pipefail

COMPOSE_ENV_FILE="${COMPOSE_ENV_FILE:-/opt/espacio/.env}"
COMPOSE_FILE="${1:-infra/aws/docker-compose.qa.yml}"
LB_URL="${LB_URL:-http://127.0.0.1:8080}"
HEALTH_PATH="${HEALTH_PATH:-/actuator/health}"
ATTEMPTS="${ATTEMPTS:-6}"

tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT
touch "$tmp_dir/upstreams"

for i in $(seq 1 "$ATTEMPTS"); do
  body="$tmp_dir/body"
  headers="$tmp_dir/headers"
  code="$(curl -sS -o "$body" -D "$headers" -w '%{http_code}' "${LB_URL}${HEALTH_PATH}" || true)"
  if [ "$code" != "200" ]; then
    echo "Health check attempt ${i}/${ATTEMPTS} returned HTTP ${code}; skipping upstream sample" >&2
    continue
  fi
  if ! grep -q '"status":"UP"' "$body"; then
    echo "Health check attempt ${i}/${ATTEMPTS} did not report status UP; skipping upstream sample" >&2
    continue
  fi
  header_value="$(awk 'BEGIN{IGNORECASE=1} /^X-Upstream-Server:/{sub(/\r$/, ""); sub(/^[^:]*:[[:space:]]*/, ""); print}' "$headers")"
  if [ -n "$header_value" ]; then
    printf '%s\n' "$header_value" \
      | tr ',' '\n' \
      | sed 's/^[[:space:]]*//; s/[[:space:]]*$//' \
      | sed '/^$/d' >> "$tmp_dir/upstreams"
  fi
done

sort -u "$tmp_dir/upstreams" > "$tmp_dir/upstreams_sorted"
upstream_count="$(grep -c . "$tmp_dir/upstreams_sorted" || true)"
upstream_list="$(tr '\n' ' ' < "$tmp_dir/upstreams_sorted")"
echo "Healthy backend replicas behind Nginx LB: ${upstream_count} (${upstream_list})"

if [ "$upstream_count" -lt 2 ]; then
  echo "Expected both HA backend replicas to serve 200 UP traffic through backend-lb" >&2
  docker compose --env-file "$COMPOSE_ENV_FILE" -f "$COMPOSE_FILE" ps >&2 || true
  exit 1
fi
