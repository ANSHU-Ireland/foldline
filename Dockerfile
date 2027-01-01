FROM node:26-bookworm-slim@sha256:91800df00693b328158b9ed5ed77eb28d63afdba500fed37789eed57dc17e214 AS base
WORKDIR /app

FROM base AS build
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=proxy_ca \
    if [ -f /run/secrets/proxy_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca; fi && \
    npm ci --strict-ssl=true --no-fund --no-audit --ignore-scripts
COPY . .
RUN mkdir -p sources && npm run build

FROM base AS production
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATA_DIR=/var/lib/foldline BACKUP_DIR=/var/backups/foldline
# One read-only build mount keeps Vite and test fixtures out of runtime layers.
RUN --mount=type=bind,from=build,source=/app,target=/compiled \
    install -d -o node -g node -m 0700 /var/lib/foldline /var/backups/foldline && \
    mkdir -p node_modules src && \
    cp -R /compiled/node_modules/react /compiled/node_modules/react-dom \
      /compiled/node_modules/scheduler /compiled/node_modules/lucide-react node_modules/ && \
    cp -R /compiled/dist /compiled/render /compiled/scripts /compiled/sources /compiled/licenses . && \
    cp /compiled/Foldline-Pitch.* /compiled/Foldline-Field-Guide.pdf /compiled/FREELANCE-SALES.md /compiled/COMPETITIVE-RESEARCH.md . && \
    cp /compiled/package.json /compiled/settings.json /compiled/*.mjs . && \
    cp /compiled/src/*.js src/ && chmod -R a+rX /app
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:3000/api/settings',{signal:AbortSignal.timeout(3500)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.mjs"]
