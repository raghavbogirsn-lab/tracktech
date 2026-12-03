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

## Switching to PostgreSQL in Production

1. Provision a PostgreSQL instance and set `DATABASE_URL="postgresql://user:pass@host:5432/tracktech?schema=public"`.
2. Update `datasource db { provider = "postgresql" }` in `backend/prisma/schema.prisma`.
3. Generate fresh PostgreSQL migrations with `npx prisma migrate dev --name init_pg`.
