# PickLog en un solo servicio: el backend (Node + Hono) sirve la API, las APIs externas
# simuladas y la web compilada. Sirve para Render, Railway, Fly.io o un servidor propio.
#
#   docker build -f despliegue/Dockerfile -t picklog .
#   docker run -p 8787:8787 -e SECRETO_TOKEN=<32+ caracteres> picklog
#
# Contexto de build: la raíz del repo (necesita compartido/, backend/ y frontend/).

# ── Web ──────────────────────────────────────────────────────────────────────
FROM node:24-slim AS web
WORKDIR /app
COPY compartido ./compartido
COPY frontend/package.json frontend/package-lock.json ./frontend/
RUN cd frontend && npm ci --no-audit --no-fund
COPY frontend ./frontend
RUN cd frontend && npm run build-only

# ── Backend ──────────────────────────────────────────────────────────────────
FROM node:24-slim AS api
WORKDIR /app
COPY compartido ./compartido
COPY backend/package.json backend/package-lock.json ./backend/
RUN cd backend && npm ci --no-audit --no-fund
COPY backend ./backend
RUN cd backend && npm run build && npm prune --omit=dev

# ── Imagen final ─────────────────────────────────────────────────────────────
FROM node:24-slim
ENV NODE_ENV=production \
    TZ=America/Lima \
    PUERTO=8787 \
    DIR_WEB=/app/web \
    DIR_DATOS=/app/datos
WORKDIR /app/backend
COPY --from=api /app/backend/package.json ./
COPY --from=api /app/backend/node_modules ./node_modules
COPY --from=api /app/backend/dist ./dist
COPY --from=web /app/frontend/dist /app/web
RUN mkdir -p /app/datos && chown -R node:node /app/datos
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://localhost:'+(process.env.PORT||process.env.PUERTO)+'/api/salud').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/servidor.js"]
