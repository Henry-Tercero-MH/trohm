# --------------------------
# Stage 1: Build
# --------------------------
FROM node:20-bullseye AS builder

WORKDIR /app

# Copiar package.json y package-lock.json
COPY package*.json ./

# Instalar todas las dependencias (dev + prod)
RUN npm install

# Copiar todo el proyecto
COPY . .

# Dar permisos al binario de Prisma
RUN chmod +x node_modules/.bin/prisma

# Generar cliente de Prisma
RUN npm run prisma -- generate

# Compilar TypeScript
RUN npm run build

# --------------------------
# Stage 2: Production
# --------------------------
FROM node:20-bullseye-slim

WORKDIR /app

# Copiar solo las dependencias de producción
COPY package*.json ./
RUN npm install --omit=dev

# Copiar build + cliente de Prisma generado
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client
# Exponer puerto
EXPOSE 4000

# Copiar documentación OpenAPI generada (para Swagger) al dist en producción
COPY --from=builder /app/src/docs ./dist/docs

# Instalar Prisma CLI en la imagen final para poder ejecutar migraciones en entrypoint
RUN npm install prisma --no-save

# Copiar entrypoint y darle permisos
COPY ./entrypoint.sh ./entrypoint.sh
RUN chmod +x ./entrypoint.sh

# Comando final: entrypoint ejecutará migraciones y luego arrancará la app
ENTRYPOINT ["./entrypoint.sh"]
