FROM node:22-bookworm-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
RUN npm ci --workspace apps/api --include-workspace-root --no-fund --no-audit
COPY scripts/sync-data.mjs scripts/
COPY docs/prototypes/data docs/prototypes/data
COPY docs/prototypes/assets docs/prototypes/assets
RUN npm run sync:data
COPY apps/api apps/api
RUN npm run db:generate && npm run build:api && mkdir -p /app/apps/api/uploads && chown node:node /app/apps/api/uploads
WORKDIR /app/apps/api
ENV NODE_ENV=production
USER node
EXPOSE 3001
CMD ["sh", "-c", "npm run prisma:migrate && npm run prisma:seed && exec node dist/main.js"]
