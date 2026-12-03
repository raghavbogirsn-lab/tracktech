# Track Tech Deployment Guide

## Environments
Maintain separate `.env` files for `development`, `testing`, `staging`, and `production`. Never commit `.env` secrets or expose backend keys in `NEXT_PUBLIC_*` variables.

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
