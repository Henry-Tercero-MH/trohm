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
