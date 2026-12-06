FROM node:24-bookworm-slim AS web-build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json vite.config.ts index.html ./
COPY src/ src/
COPY shared/ shared/
COPY public/ public/
RUN npm run build

FROM caddy:2-alpine AS web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=web-build /app/dist/ /srv/

FROM node:24-bookworm-slim AS api
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && mkdir -p /var/lib/gilmok && chown node:node /var/lib/gilmok && chmod 700 /var/lib/gilmok
COPY server/ server/
COPY shared/ shared/
USER node
ENV HOST=0.0.0.0 PORT=8787 DATA_DIR=/var/lib/gilmok NODE_ENV=production
CMD ["node", "server/index.mjs"]
