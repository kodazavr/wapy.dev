ARG NODE_IMAGE=node:26-alpine

# Base
FROM ${NODE_IMAGE} AS base
WORKDIR /app

FROM base AS production-deps
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --force --ignore-scripts

FROM base AS builder
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL="postgresql://user:pass@localhost:5432/db?schema=public"

# Copy source code
COPY . .

# Build the application
RUN npm ci --include=dev --force
RUN npm run build

FROM base AS runner
WORKDIR /app

# Add metadata about your image
LABEL org.opencontainers.image.source="https://github.com/kodazavr/wapy.dev"
LABEL org.opencontainers.image.description="Wapy.dev - Track, manage, and optimize your recurring expenses in one powerful dashboard"
LABEL org.opencontainers.image.licenses="MIT + Commons Clause"

# Disable telemetry
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

# Copy necessary files from builder
COPY --from=builder /app/public ./public/
COPY --from=production-deps /app/node_modules ./node_modules
COPY --from=builder /app/prisma/schema.prisma ./prisma/schema.prisma
COPY --from=builder /app/prisma.config.ts ./
COPY --from=builder /app/migrations ./migrations/
COPY --from=builder /app/src/prisma ./src/prisma/
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/scripts/entrypoint.sh ./
COPY --from=builder /app/scripts/migrate.mjs ./scripts/migrate.mjs
COPY --from=builder /app/LICENSE ./

RUN chmod +x ./entrypoint.sh

# Expose port
EXPOSE 3000 5555

# Start the application
CMD ["/bin/sh", "./entrypoint.sh"]
