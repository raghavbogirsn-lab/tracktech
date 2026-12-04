# Track Tech Deployment Guide

## Environments
Maintain separate `.env` files for `development`, `testing`, `staging`, and `production`. Never commit `.env` secrets or expose backend keys in `NEXT_PUBLIC_*` variables.

## Vercel Full-Stack Deployment (Vercel Services — Beta)

Track Tech ships both the Next.js PWA (`frontend/`) and the Express/Prisma API (`backend/`) inside a single Vercel project using **Vercel Services (Beta)** configured in [vercel.json](../vercel.json):

- `/api/*` → routed to `backend` (`src/index.ts`, PostgreSQL Prisma Client generated from `backend/prisma/schema.postgres.prisma`)
- `/*` → routed to `frontend` (`frontend/`, Next.js 15)

### Required Vercel Environment Variables
Set these in **Vercel Project → Settings → Environment Variables**:
- `DATABASE_URL` — Supabase PgBouncer connection string (`postgresql://postgres.pophkwwnopayiarhvsgj:<DB_PASSWORD>@aws-0-ap-northeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true`)
- `DIRECT_URL` — Supabase direct PostgreSQL URI (`postgresql://postgres:<DB_PASSWORD>@db.pophkwwnopayiarhvsgj.supabase.co:5432/postgres`)
- `SUPABASE_URL` — `https://pophkwwnopayiarhvsgj.supabase.co`
- `SUPABASE_PUBLISHABLE_KEY` — `sb_publishable_JOPfSTR58KU-D46ozA4MNg_Zqv_EUgr`
- `JWT_SECRET` — Strong 32+ character secret
- `COOKIE_SECRET` — Strong 32+ character secret
- `NEXT_PUBLIC_API_URL` — `/api` (same-origin proxy to the `backend` Vercel service)
- `MAPS_PROVIDER` — `openstreetmap`

## Production Checklist
1. **Database:** Provision managed PostgreSQL (`DATABASE_URL`) and run `npx prisma migrate deploy`.
2. **Backend (Node.js / Express):**
   - Set `NODE_ENV=production`, strong `JWT_SECRET` (32+ chars), `COOKIE_SECRET`, and `FRONTEND_URL=https://your-domain.com`.
   - Build: `npm --prefix backend run build`
   - Run: `npm --prefix backend run start`
3. **Frontend (Next.js PWA):**
   - Set `NEXT_PUBLIC_API_URL=https://api.your-domain.com/api` and `NEXT_PUBLIC_WS_URL=wss://api.your-domain.com`.
   - Build: `npm --prefix frontend run build`
   - Run: `npm --prefix frontend run start`
4. **TLS & Reverse Proxy:** Terminate HTTPS at Nginx / Cloud Load Balancer so `httpOnly`, `Secure`, and `SameSite` cookies and WebSockets (`wss://`) work securely.
