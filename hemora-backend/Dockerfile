# syntax=docker/dockerfile:1

FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps

COPY tsconfig.json prisma7.config.ts ./
COPY prisma ./prisma
COPY src ./src

# Dummy DATABASE_URL satisfies prisma7.config.ts during client generation
RUN DATABASE_URL=postgresql://postgres:postgres@localhost:5432/hemora \
    npx prisma generate --config prisma7.config.ts
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --legacy-peer-deps

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src/generated ./dist/src/generated
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma7.config.ts ./prisma7.config.ts

EXPOSE 5000

CMD ["node", "dist/src/server.js"]
