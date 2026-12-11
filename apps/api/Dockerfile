# syntax=docker/dockerfile:1
#
# Imagen de la API (@cartela/api). Contexto de build: la RAÍZ del monorepo
# (docker compose lo hace así: `build.context: .`, `dockerfile: apps/api/Dockerfile`).
#
#   docker build -f apps/api/Dockerfile -t cartela-api .
#
# - build:   instala dependencias del workspace, empaqueta con tsup (con @cartela/shared
#            dentro) y genera un node_modules solo de producción con `pnpm deploy`.
# - runtime: node:24-bookworm-slim, usuario no root `node` (uid 1000), solo dist + deps de prod.
#
# El esquema de la BD NO lo crea la API: lo aplica Flyway antes de arrancar (docker-compose.yml).

ARG NODE_IMAGE=node:24-bookworm-slim

FROM ${NODE_IMAGE} AS build
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    CI=true
# Herramientas por si alguna dependencia nativa (better-sqlite3) tiene que compilarse
# en una plataforma sin binario precompilado. No llegan a la imagen final.
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /repo

# 1) Dependencias (capa cacheable: solo cambia si cambian los manifiestos o el lockfile).
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter "@cartela/api..."

# 2) Código y build.
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @cartela/api build

# 3) node_modules de producción (sin devDependencies; @cartela/shared ya va en el bundle).
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm --filter @cartela/api deploy --prod --legacy /out


FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4000 \
    DATABASE_PATH=/data/db/cartela.db \
    STORAGE_DIR=/data/files
WORKDIR /app

# El código queda propiedad de root (solo lectura para la app); solo /data es escribible.
COPY --from=build /out/package.json ./package.json
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /repo/apps/api/dist ./dist
RUN mkdir -p /data/db /data/files && chown -R node:node /data

USER node
EXPOSE 4000
VOLUME ["/data/db", "/data/files"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 4000) + '/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

CMD ["node", "--enable-source-maps", "dist/main.js"]
