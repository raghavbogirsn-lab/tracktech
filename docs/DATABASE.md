# Track Tech Database Schema & External Dependencies

## Relational Schema Overview (`backend/prisma/schema.prisma`)

All 35+ requested domain tables are implemented with primary keys, foreign keys, unique constraints, indexes, and `createdAt`/`updatedAt` timestamps:

1. **Identity & RBAC:** `User`, `UserProfile`, `Role`, `Permission`, `RolePermission`, `UserRole`, `OtpVerification`
2. **Stations & Indoor GIS:** `Station`, `StationPlatform`, `StationFacility`, `StationMap`
3. **Trains & Live Operations:** `Train`, `TrainRoute`, `TrainSchedule`, `TrainRunningDay`, `TrainLocation`, `TrainDelayPrediction`
4. **Coach Positioning:** `CoachFormation`, `Coach`, `CoachStoppingPosition`
5. **Booking & Journeys:** `Booking`, `BookingPassenger`, `JourneyRecord`, `JourneyTracking`, `PaymentReference`
6. **Smart Reminders & Privacy:** `Notification`, `NotificationPreference`, `ReminderSchedule`, `LocationPermissionRecord`
7. **Food Partners:** `FoodPartner`, `FoodMenu`, `FoodOrder`, `FoodOrderItem`
8. **Operations, Integrations & Support:** `APIIntegration`, `IntegrationLog`, `AdminAuditLog`, `SupportTicket`, `SavedStation`, `SavedPassenger`

## Migrations

- Initial migration created at `backend/prisma/migrations/20261203120054_init/migration.sql`.
- Apply migrations locally: `npx prisma migrate dev`
- Deploy migrations in staging/production: `npx prisma migrate deploy`

## Connected Supabase PostgreSQL Database (`pophkwwnopayiarhvsgj`)

Track Tech includes a dedicated PostgreSQL schema (`backend/prisma/schema.postgres.prisma`) and initial migration (`backend/prisma/migrations_postgres/0001_init_tracktech/migration.sql`) already applied and seeded on Supabase project **`pophkwwnopayiarhvsgj`** (`ap-northeast-1`) with Row-Level Security (RLS) enabled across all 39 tables.

### Switching Local Backend Runtime from SQLite to Supabase PostgreSQL

1. Add your Supabase database password to `backend/.env`:
   - `DATABASE_URL="postgresql://postgres.pophkwwnopayiarhvsgj:<DB_PASSWORD>@aws-0-ap-northeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true"`
   - `DIRECT_URL="postgresql://postgres:<DB_PASSWORD>@db.pophkwwnopayiarhvsgj.supabase.co:5432/postgres"`
   - `SUPABASE_URL="https://pophkwwnopayiarhvsgj.supabase.co"`
   - `SUPABASE_PUBLISHABLE_KEY="sb_publishable_JOPfSTR58KU-D46ozA4MNg_Zqv_EUgr"`
2. Regenerate the Prisma Client for PostgreSQL and restart the backend:
   ```powershell
   cd backend
   Copy-Item prisma/schema.postgres.prisma prisma/schema.prisma -Force
   npx prisma generate
   npm run build
   ```
