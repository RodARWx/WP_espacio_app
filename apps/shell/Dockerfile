# syntax=docker/dockerfile:1

# --- Stage 1: Build with Node 22 + pnpm ---
FROM node:22-alpine AS builder
WORKDIR /app

RUN npm install -g pnpm@9.15.0

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml* ./
COPY apps/shell/ ./apps/shell/
COPY apps/mf-catalog/ ./apps/mf-catalog/
COPY packages/ ./packages/

RUN if [ -f apps/shell/package.json ]; then \
      pnpm install --frozen-lockfile --filter shell... --filter @espacio/mf-catalog... && \
      VITE_MF_CATALOG_BASE=/mf-catalog/ pnpm --filter @espacio/mf-catalog build && \
      VITE_MF_CATALOG_URL=/mf-catalog/remoteEntry.js pnpm --filter shell build && \
      mkdir -p apps/shell/dist/mf-catalog && \
      cp -r apps/mf-catalog/dist/. apps/shell/dist/mf-catalog/ && \
      find apps/shell/dist -type f -name "*.map" -delete; \
    else \
      mkdir -p apps/shell/dist && \
      printf '<!doctype html><html><body><h1>ESPACIO Shell</h1></body></html>\n' > apps/shell/dist/index.html; \
    fi

# --- Stage 2: Non-root Nginx runtime ---
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

COPY apps/shell/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/shell/dist /usr/share/nginx/html

USER 101

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
