# Hai ảnh từ một file: `server` là máy chủ game, `web` là Caddy kèm file tĩnh.

FROM node:26-slim AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/client/package.json apps/client/
COPY apps/server/package.json apps/server/
COPY packages/config/package.json packages/config/
COPY packages/protocol/package.json packages/protocol/
COPY packages/sim/package.json packages/sim/
COPY packages/text/package.json packages/text/

FROM manifests AS build-client
RUN npm ci --no-audit --no-fund -w @smtb/client --include-workspace-root=false
COPY apps/client apps/client
COPY packages packages
COPY tsconfig.base.json ./
RUN npm run build -w @smtb/client

FROM manifests AS server
ENV NODE_ENV=production
RUN npm ci --no-audit --no-fund --omit=dev -w @smtb/server --include-workspace-root=false && npm cache clean --force
COPY packages packages
COPY apps/server apps/server
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
# Node chạy thẳng TypeScript, không cần bước biên dịch.
CMD ["node", "apps/server/src/main.ts"]

FROM caddy:2-alpine AS web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build-client /app/apps/client/dist /srv
