FROM node:20-bullseye-slim AS builder

WORKDIR /app

# Install production deps in the builder
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

# Copy prisma schema and source, then generate client for the container runtime
COPY prisma ./prisma
COPY tsconfig.json ./
COPY src ./src

# Generate Prisma client for the runtime and build
RUN npx prisma generate
RUN npm run build
RUN npm install --only=production


FROM node:20-bullseye-slim AS runner
WORKDIR /app

ENV NODE_ENV=production

# Copy production deps and built app from builder
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY package.json ./

EXPOSE 4000
ENV PORT=4000

CMD ["node", "dist/index.js"]
