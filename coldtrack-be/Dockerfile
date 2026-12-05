FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig*.json ./
COPY apps ./apps
COPY libs ./libs
RUN npm run build && npm prune --omit=dev

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node

FROM runtime AS api
CMD ["node", "dist/apps/api/src/main.js"]

FROM runtime AS ingest
CMD ["node", "dist/apps/ingest/src/main.js"]

FROM runtime AS publisher
CMD ["node", "dist/apps/worker/src/main.js"]

FROM runtime AS simulator
USER root
RUN mkdir -p /data && chown node:node /data
USER node
CMD ["node", "dist/apps/simulator/src/main.js"]
