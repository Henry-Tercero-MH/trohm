# Etapa 1: Builder
FROM node:20-bullseye-slim AS builder

WORKDIR /app

# Copiamos los archivos de dependencias
COPY package*.json ./

# 👇 Instalar TODAS las dependencias (incluye TypeScript y Prisma)
RUN npm install

# Copiar el resto del código fuente
COPY . .

# Generar el cliente de Prisma y compilar el proyecto TypeScript
RUN npx prisma generate
RUN npm run build


# Etapa 2: Runner (Producción)
FROM node:20-bullseye-slim AS runner

WORKDIR /app
ENV NODE_ENV=production

# Copiar archivos necesarios desde el builder
COPY package*.json ./
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma

# 👇 Instalar solo dependencias de producción
RUN npm ci --omit=dev

# Exponer puerto y definir comando de arranque
EXPOSE 4000
ENV PORT=4000

CMD ["node", "dist/index.js"]
