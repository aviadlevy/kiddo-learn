# Self-hosted English Fun: the static app plus the Family sync Functions with a KV store on disk.

# dist is the same on every CPU, so build it once on the build host's own arch.
FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# shortcut: runs `wrangler pages dev` (Cloudflare's own local runtime, workerd) so the Functions run unchanged; write a Node adapter over server/ if it proves unstable.
FROM node:22-bookworm-slim
ENV CI=true WRANGLER_SEND_METRICS=false
WORKDIR /app
# workerd refuses to start without system CA certificates, which the slim image lacks.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package-lock.json ./
# Pin wrangler to the version in the lockfile, without the rest of the dev dependencies.
RUN npm install --global "wrangler@$(node -p "require('./package-lock.json').packages['node_modules/wrangler'].version")" \
 && npm cache clean --force \
 && mkdir /data && chown node:node /app /data
USER node
COPY --chown=node:node functions functions
COPY --chown=node:node server server
COPY --chown=node:node src src
COPY --from=build --chown=node:node /app/dist dist
VOLUME /data
EXPOSE 8788
CMD ["wrangler", "pages", "dev", "dist", "--ip", "0.0.0.0", "--port", "8788", "--kv", "FAMILY_KV", "--persist-to", "/data", "--show-interactive-dev-session=false"]
