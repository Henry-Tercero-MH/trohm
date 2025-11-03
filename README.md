# Backend

Tecnologías propuestas: Node.js + TypeScript, Express, Prisma (PostgreSQL), Socket.IO, Swagger/OpenAPI.

Archivos/acciones iniciales:
- `src/` — código fuente
- `prisma/schema.prisma` — esquema de la BD
- `Dockerfile` — para desplegar
- `.env.example` — variables de entorno (ver archivo en raíz)

Próximo: inicializar proyecto con npm/yarn, instalar dependencias y crear el esquema Prisma.

Seed y pruebas locales
1. Instala dependencias:
	- `cd backend && npm install`
2. Genera cliente Prisma y crea migración:
	- `npx prisma generate`
	- `npx prisma migrate dev --name init`
3. Ejecuta el seed para crear datos de ejemplo (usuarios `alice` y `bob`):
	- `npm run seed`

Endpoints añadidos en esta etapa:
- `POST /api/auth/register` — registrar usuario
- `POST /api/auth/login` — login, responde `token`
- `GET /api/posts` — feed público
- `POST /api/posts` — crear post (Bearer token requerido)
- `DELETE /api/posts/:id` — borrar post (propietario)

Swagger: `/api/docs` (ver `src/docs/openapi.yaml`)

## Desarrollo local con Docker Compose

He añadido un `docker-compose.yml` en la carpeta `backend/` para facilitar pruebas locales. Este `docker-compose` levanta un servicio `db` (Postgres) y `backend` (tu aplicación).

Comandos rápidos:

```bash
cd backend
docker compose up --build
```

Por defecto el `docker-compose.yml` define:
- Postgres expuesto en el puerto local `5433` (mapea el `5432` del contenedor)
- Backend en `4000`
- `DATABASE_URL` configurado apuntando al servicio `db`

El `entrypoint` de la imagen ejecuta `npx prisma migrate deploy` antes de arrancar la app. El seed es destructivo y requiere `FORCE_SEED=true` para ejecutarse; ejemplo para ejecutar seed manualmente:

```bash
docker compose run --rm -e FORCE_SEED=true backend sh -c "npm run seed"
```

Si prefieres que prepare una versión que espere activamente a que Postgres esté listo antes de ejecutar migraciones (wait-for-it / healthcheck), puedo añadirlo.

