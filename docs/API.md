# Track Tech REST & Streaming API Documentation

Base URL: `http://localhost:4000/api`

All responses follow the envelope:
```json
{ "success": true, "data": ... }
```
or on error:
```json
{ "success": false, "error": { "code": "...", "message": "..." } }
```

## Health
- `GET /api/health` — Returns service health and configured external integration status flags.

## Authentication (`/api/auth`)
- `POST /api/auth/register` — Register passenger account (`email`, `password`, `fullName`, optional `phone`, `homeStationCode`).
- `POST /api/auth/login` — Authenticate and receive JWT + `httpOnly` cookie (`tracktech_token`).
- `POST /api/auth/logout` — Clear session cookie.
- `POST /api/auth/request-otp` — Generate 6-digit hashed OTP (`REGISTER`, `LOGIN`, `PASSWORD_RESET`).
- `POST /api/auth/verify-otp` — Validate OTP code.
- `POST /api/auth/forgot-password` — Verify OTP and update password hash.
- `GET /api/auth/me` — Get current authenticated user, roles, and profile.

## Trains & Live Tracking (`/api/trains`)
- `GET /api/trains/search?from=&to=&q=&date=&travelClass=&category=&departureSlot=&sortBy=`
- `GET /api/trains/:id` — Train details, route stops, running days, schedules, coach formation.
- `GET /api/trains/:id/schedule` & `GET /api/trains/:id/route`
- `GET /api/trains/:id/live?date=YYYY-MM-DD` — Live location, route progress, and Delay Prediction Engine output.
- `GET /api/trains/:id/stream` — Server-Sent Events (SSE) real-time live update stream.
- `GET /api/trains/:id/coach-position?station=NDLS&coach=B2` — Coach formation & platform stopping position.

## Stations & Indoor Navigation (`/api/stations`)
- `GET /api/stations/search?q=` — Autocomplete by code, name, city, or state.
- `GET /api/stations/:id` — Station details, platforms, facilities, food partners.
- `GET /api/stations/:id/platforms` — Platform accessibility & length records.
- `GET /api/stations/:id/map?from=&to=&accessible=true|false` — Indoor layout & Dijkstra walking route.

## Bookings & PNR (`/api/bookings`)
- `GET /api/bookings/pnr/:pnr` — 10-digit PNR enquiry (local DB + demo sample `1234567890`).
- `GET /api/bookings` *(Auth)* — User bookings bucketed into `upcoming`, `completed`, `pending`, `cancelled`.
- `POST /api/bookings/initiate` *(Auth)* — Idempotent booking initiation (`PENDING_PROVIDER`).
- `POST /api/bookings/:id/confirm-demo` *(Auth)* — Demo sandbox confirmation or simulated payment failure.
- `POST /api/bookings/:id/cancel` *(Auth)* — Cancel booking & associated pending reminders.
- `GET /api/bookings/:id` *(Auth, owner only)* — Booking details.

## Passenger Dashboard (`/api/passenger`, Auth required)
- `GET /api/passenger/dashboard`
- `PUT /api/passenger/profile`
- `POST /api/passenger/journeys`
- `POST /api/passenger/journeys/:id/evaluate-reminder`
- `GET /api/passenger/notifications`
- `GET /api/passenger/notifications/stream` (SSE)
- `PATCH /api/passenger/notifications/:id/read`
- `POST /api/passenger/notifications/preferences`
- `POST /api/passenger/location-permission`
- `POST /api/passenger/saved-stations` / `DELETE /api/passenger/saved-stations/:id`
- `POST /api/passenger/saved-passengers` / `DELETE /api/passenger/saved-passengers/:id`

## Food & Support (`/api/food`, `/api/support`)
- `GET /api/food/partners?station=&search=`
- `GET /api/food/orders` *(Auth)*
- `POST /api/food/orders` *(Auth)*
- `PATCH /api/food/orders/:id/status` *(Auth)*
- `POST /api/support/tickets` *(Optional Auth)*
- `GET /api/support/tickets` *(Auth)*

## Admin Control Panel (`/api/admin`, Auth + `ADMIN` or `SUPER_ADMIN` role required)
- `GET /api/admin/dashboard` & `GET /api/admin/analytics`
- `GET /api/admin/trains`, `POST /api/admin/trains`, `PUT /api/admin/trains/:id`
- `POST /api/admin/trains/:id/routes`
- `PUT /api/admin/trains/:id/coach-formation`
- `GET /api/admin/stations`, `POST /api/admin/stations`, `PUT /api/admin/stations/:id`
- `POST /api/admin/stations/:id/platforms`, `PUT /api/admin/stations/:id/platforms`
- `POST /api/admin/platform-changes` — Updates train route, coach stopping positions, passenger journeys, and pushes alerts.
- `POST /api/admin/notifications` — Broadcast operational announcement/delay/cancellation.
- `GET /api/admin/users`, `PATCH /api/admin/users/:id/status`
- `GET /api/admin/support-tickets`, `PATCH /api/admin/support-tickets/:id`
- `GET /api/admin/integrations`, `GET /api/admin/logs`
- `GET /api/admin/food-partners`, `PATCH /api/admin/food-partners/:id`
