# Self-hosted English Fun: the built app and the Family sync API in one small Node server, Families kept as files in /data.

# The output is the same on every CPU, so build once on the build host's own arch.
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm run build:server

FROM node:22-alpine
ENV NODE_ENV=production PORT=8788 DATA_DIR=/data DIST_DIR=/app/dist
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY --from=build /app/dist dist
COPY --from=build /app/dist-server/serve.mjs serve.mjs
USER node
VOLUME /data
EXPOSE 8788
CMD ["node", "serve.mjs"]
