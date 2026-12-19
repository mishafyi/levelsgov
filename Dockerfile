FROM node:22-alpine AS base

# Install dependencies only when needed
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci

# Build the application
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Production image
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
# The OPM data sync (scripts/download.py, a Coolify scheduled task in this container): Python lists OPM's files,
# DuckDB loads each Parquet file straight into Postgres. Its extensions are installed here, where nextjs can read them.
RUN apk add --no-cache python3 py3-psycopg2 py3-requests duckdb && \
    duckdb -c "SET extension_directory='/opt/duckdb-extensions'; INSTALL httpfs; INSTALL postgres;" && \
    chmod -R a+rX /opt/duckdb-extensions
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --chown=nextjs:nodejs scripts ./scripts

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
CMD ["node", "server.js"]
