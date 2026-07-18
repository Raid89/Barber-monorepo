# Barber SaaS

MVP SaaS multiempresa para gestion de barberias. Incluye monorepo pnpm, API NestJS, frontend Angular standalone, PostgreSQL, Prisma, JWT y Docker Compose.

## Stack

- Monorepo con pnpm workspaces
- Frontend: Angular 22 standalone
- Backend: NestJS 11
- Base de datos: PostgreSQL 17
- ORM: Prisma 6.19
- Autenticacion: JWT + bcrypt

## Requisitos

- Node.js 22 o superior
- pnpm 11
- Docker y Docker Compose

## Variables de entorno

Copia el ejemplo del API:

```bash
cp apps/api/.env.example apps/api/.env
```

Valores locales esperados:

```env
DATABASE_URL="postgresql://barber:barber_password@localhost:5432/barber_saas"
JWT_SECRET="change-me-in-production"
JWT_EXPIRES_IN="1d"
PORT=3000
WEB_ORIGIN="http://localhost:4200"
WEB_PUBLIC_URL="http://localhost:4200"
RESEND_API_KEY=""
MAIL_FROM_NAME="Barber SaaS"
MAIL_FROM_EMAIL="reservas@tu-dominio.com"
MAIL_REPLY_TO="reservas@tu-dominio.com"
```

El frontend usa `apps/web/src/environments/environment.ts` en desarrollo y `environment.prod.ts` en build productivo. Por defecto:

- Desarrollo: `http://localhost:3000/api`
- Produccion: `/api`

Para enviar correos transaccionales con Resend, configura `RESEND_API_KEY` y un `MAIL_FROM_EMAIL` perteneciente a tu dominio verificado. `WEB_PUBLIC_URL` debe ser la URL pública de la app; se usa para construir el enlace de gestión de reservas que recibe el cliente.

Los recordatorios automaticos se configuran por barberia en horas antes de la cita, por ejemplo 1, 2, 24 o 72. La API revisa citas proximas cada 5 minutos y envia un solo recordatorio por cita cuando entra en la ventana configurada.

Los correos de citas incluyen enlaces para confirmar, cancelar y gestionar la reserva. Cuando una cita se crea desde el portal publico, el cliente se busca por email dentro del negocio; si no existe, se crea automaticamente.

## Instalacion

```bash
pnpm install
```

## Base de datos

Levantar PostgreSQL:

```bash
docker compose up -d
```

Ejecutar migraciones:

```bash
pnpm prisma:migrate
```

Cargar datos demo:

```bash
pnpm prisma:seed
```

## Ejecucion local

API:

```bash
pnpm dev:api
```

Frontend:

```bash
pnpm dev:web
```

Tambien puedes ejecutar ambos paquetes en paralelo:

```bash
pnpm dev
```

## URLs locales

- Frontend: http://localhost:4200
- Health check: http://localhost:3000/api/health
- API base: http://localhost:3000/api

## Usuario demo

- Email: `admin@demo.com`
- Password: `Admin123*`

## Scripts

- `pnpm dev`: ejecuta web y API en paralelo
- `pnpm dev:web`: ejecuta Angular en `localhost:4200`
- `pnpm dev:api`: ejecuta NestJS en `localhost:3000`
- `pnpm build`: compila todos los paquetes
- `pnpm build:web`: compila Angular
- `pnpm build:api`: compila NestJS
- `pnpm lint`: validacion TypeScript en todos los paquetes
- `pnpm prisma:migrate`: corre `prisma migrate dev`
- `pnpm prisma:seed`: carga seed demo

## Endpoints principales

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/clients`
- `POST /api/clients`
- `GET /api/clients/:id`
- `PATCH /api/clients/:id`
- `DELETE /api/clients/:id`
- `GET /api/barbers`
- `POST /api/barbers`
- `PATCH /api/barbers/:id`
- `DELETE /api/barbers/:id`
- `GET /api/services`
- `POST /api/services`
- `PATCH /api/services/:id`
- `DELETE /api/services/:id`
- `GET /api/appointments`
- `POST /api/appointments`
- `PATCH /api/appointments/:id`
- `DELETE /api/appointments/:id`
- `GET /api/reports/sales-summary?from=YYYY-MM-DD&to=YYYY-MM-DD`
- `GET /api/public/booking/:slug`
- `GET /api/public/booking/:slug/availability`
- `POST /api/public/booking/:slug`
- `GET /api/public/booking/:slug/manage/:token`
- `GET /api/public/booking/:slug/manage/:token/availability`
- `PATCH /api/public/booking/:slug/manage/:token/reschedule`
- `PATCH /api/public/booking/:slug/manage/:token/cancel`

## Multiempresa

Todos los registros operativos incluyen `businessId`. La API toma el negocio desde el JWT y cada consulta, actualizacion o eliminacion filtra por `businessId`, evitando acceso cruzado entre negocios.
