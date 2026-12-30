ARG NODE_IMAGE=node:26-alpine

# Generate the portable Prisma client without target-platform emulation.
FROM --platform=$BUILDPLATFORM ${NODE_IMAGE} AS prisma-generator
WORKDIR /app
ENV NODE_ENV=production
ENV DATABASE_URL="postgresql://user:pass@localhost:5432/db?schema=public"
COPY . .
RUN npm ci --force
RUN npx prisma generate

# Base
FROM ${NODE_IMAGE} AS base
WORKDIR /app

FROM base AS builder
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL="postgresql://user:pass@localhost:5432/db?schema=public"

# Copy source code
COPY . .

# Build the application
RUN npm ci --force
COPY --from=prisma-generator /app/src/generated/prisma ./src/generated/prisma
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
COPY --from=builder /app/prisma ./prisma/
COPY --from=builder /app/prisma.config.js ./
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/scripts/entrypoint.sh ./
COPY --from=builder /app/LICENSE ./

RUN chmod +x ./entrypoint.sh

# Install runtime dependencies needed for Prisma v7
RUN npm install prisma dotenv dotenv-expand

# Expose port
EXPOSE 3000 5555

# Start the application
CMD ["/bin/sh", "./entrypoint.sh"]
