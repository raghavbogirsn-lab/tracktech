# Track Tech Technical Architecture

## 1. Architectural Decisions & Rationale

| Layer | Technology | Decision & Rationale |
|---|---|---|
| Frontend | Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS | Modular component architecture, responsive mobile-first design, PWA manifest + service worker support, clean separation from backend via REST + SSE. |
| Backend | Node.js + Express + TypeScript + Zod | Strictly layered `Routes → Controllers → Services → Prisma/Integrations` pattern with centralized error boundaries, Helmet security headers, rate limiting, and redacting structured logs. |
| Real-Time | WebSockets (`ws`) + Server-Sent Events (SSE) | Low-overhead streaming for live train telemetry and instant passenger operational notifications without client polling spam. |
| Database & ORM | Prisma ORM (SQLite for zero-infra local dev; PostgreSQL-ready schema) | Normalized 37-model relational schema with explicit foreign keys, unique constraints, composite indexes, and transactions. Switching to PostgreSQL in production only requires updating `provider = "postgresql"` in `prisma/schema.prisma` and `DATABASE_URL`. |
| Background Jobs | `node-cron` Reminder Worker (`reminder.worker.ts`) | Processes scheduled boarding reminders (`60, 40, 20, 15, 5` min) server-side with deduplication (`dedupeKey`) and retry counters—independent of whether the user keeps a browser tab open. |
| Indoor Navigation | Graph + Dijkstra Shortest-Path Engine (`station.service.ts`) | Computes walking distance, estimated minutes, and step-free accessible (lift-only) routes across station concourses, FOBs, lifts, escalators, and platforms. |

## 2. Truthfulness & Data Source Boundaries

Track Tech strictly enforces separation between:
1. **Official Railway Data** (`LIVE_OFFICIAL` / `OFFICIAL_API`) — active only when authorized credentials (`NTES_LIVE_API_KEY`, `PNR_API_KEY`, `IRCTC_API_KEY`) are supplied.
2. **Track Tech Algorithmic Predictions** (`TrainDelayPrediction`) — explicitly labeled *"Not an official railway announcement"*.
3. **Integration-Ready Demo Mode** (`DEMO_SIMULATED`, `INTEGRATION_READY_DEMO`, `isApproximate: true`) — clearly badged in both API payloads and UI banners so simulated data is never mistaken for official announcements.
