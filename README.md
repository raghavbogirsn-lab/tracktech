# Track Tech — Complete Smart Railway Journey Companion

> **Tagline:** Your Journey, Smarter, Safer and Simpler.  
> **Core Flow:** Search → Plan → Book → Track → Navigate → Board → Travel

Track Tech is a full-stack web application and Progressive Web Application (PWA) built for Indian Railway passengers. It unifies train search, live tracking with delay estimation, coach stopping-position lookup, interactive indoor station navigation (with step-free accessible lift routing), smart location-based boarding reminders, authorized/sandbox ticket booking, onboard food ordering, a personalized Passenger Dashboard, and an RBAC-protected Administrative Control Panel.

---

## Project Directory Structure

```text
d:\tracktech\
├── package.json                  # Monorepo root scripts
├── README.md                     # Setup, architecture & overview
├── docs/
│   ├── ARCHITECTURE.md           # Technical & architectural decisions
│   ├── API.md                    # Complete REST & SSE/WebSocket API reference
│   ├── DATABASE.md               # 35+ table relational schema & migration guide
│   ├── DEPLOYMENT.md             # Local, staging & production deployment guide
│   ├── EXTERNAL_INTEGRATIONS.md  # External API dependencies & credentials list
│   └── TESTING_REPORT.md         # Automated test & workflow verification report
├── backend/
│   ├── .env.example              # Backend environment template
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── prisma/
│   │   ├── schema.prisma         # Full normalized relational schema
│   │   ├── migrations/           # Prisma database migrations
│   │   └── seed.ts               # Seed script (demo users, trains, stations, food)
│   ├── src/
│   │   ├── app.ts                # Express app, Helmet, CORS, rate limiting, routes
│   │   ├── server.ts             # HTTP + WebSocket server + Reminder cron worker
│   │   ├── config/env.ts         # Zod-validated environment configuration
│   │   ├── lib/                  # Prisma singleton, Error hierarchy, Redacting logger
│   │   ├── middleware/           # Auth/RBAC, Zod request validation, Error handler
│   │   ├── integrations/         # External railway & notification adapters
│   │   ├── services/             # Business logic + Dijkstra nav + Reminder worker
│   │   ├── controllers/          # Request/response coordination
│   │   └── routes/               # Express route definitions
│   └── tests/
│       └── tracktech.test.ts     # End-to-end API, RBAC, IDOR & worker test suite
└── frontend/
    ├── .env.example              # Frontend environment template
    ├── package.json
    ├── next.config.ts
    ├── tailwind.config.js
    ├── public/
    │   ├── manifest.json         # PWA manifest
    │   ├── sw.js                 # Service worker
    │   └── icon.svg              # App icon
    └── src/
        ├── app/                  # Next.js App Router pages (Public, Dashboard, Admin)
        ├── components/           # Navbar, Footer, RouteMapSvg, CoachFormationView, StationIndoorMap
        ├── context/              # AuthContext
        └── lib/                  # Typed API client
```

---

## Quick Start (Local Development)

### Prerequisites
- Node.js `v20+` (verified on `v26.4.0`)
- npm `v10+`

### 1. Backend Setup
```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate dev
npm run db:seed
npm run dev
```
The backend API runs at `http://localhost:4000` (Health check: `http://localhost:4000/api/health`).

### 2. Frontend Setup
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```
The frontend web app runs at `http://localhost:3000`.

### 3. Seeded Demo Accounts
- **Passenger:** `passenger@tracktech.in` / `Passenger@123`
- **Admin:** `admin@tracktech.in` / `Admin@123`
- **Sample PNR:** `1234567890` (or seeded booking PNR `2451893201`)

### 4. Running Tests & Builds
```bash
npm run test:backend
npm run build:backend
npm run build:frontend
```
