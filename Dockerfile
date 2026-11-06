
# ==========================================
# Stage 1: Builder
# ==========================================
FROM node:22-bookworm-slim AS builder

WORKDIR /app

# Install OpenSSL for Prisma
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

# Install dependencies using lockfile
COPY package.json package-lock.json ./
RUN npm ci

# Copy Prisma configuration and all schemas
COPY prisma ./prisma
COPY prisma.config.ts ./

# Generate Prisma Client
RUN DATABASE_URL="postgresql://dummy:dummy@localhost:5432/dummy" npx prisma generate --schema=prisma

# Copy NestJS application
COPY nest-cli.json tsconfig*.json ./
COPY src ./src

# Compile application
RUN npm run build


# ==========================================
# Stage 2: Production
# ==========================================
FROM node:22-bookworm-slim AS production

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3003

# Install runtime requirements
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

# Install production dependencies
COPY package.json package-lock.json ./
RUN npm ci --omit=dev \
    && npm cache clean --force

# Copy generated Prisma Client
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

# Copy compiled application
COPY --from=builder /app/dist ./dist

# Run as non-root user
RUN chown -R node:node /app
USER node

EXPOSE 3003

CMD ["node", "dist/main.js"]

