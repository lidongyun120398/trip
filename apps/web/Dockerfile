FROM node:22-bookworm-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
ENV API_ORIGIN=http://api:3001
RUN npm ci --workspace apps/web --include-workspace-root --no-fund --no-audit
COPY scripts/sync-data.mjs scripts/
COPY docs/prototypes/data docs/prototypes/data
COPY docs/prototypes/assets docs/prototypes/assets
RUN npm run sync:data
COPY apps/web apps/web
RUN npm run build:web && chown -R node:node /app/apps/web/.next
WORKDIR /app/apps/web
ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["node", "../../node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0"]
