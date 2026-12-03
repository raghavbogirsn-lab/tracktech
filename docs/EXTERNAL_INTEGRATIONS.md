# External API Dependencies & Integration Readiness

Track Tech separates external integrations into `backend/src/integrations/`. Below is the list of external commercial/official dependencies required to move from **Integration-Ready Demo Mode** to **Live Production Railway Operations**:

| Integration Code | Purpose | Required Environment Variables | Current Local Status |
|---|---|---|---|
| `NTES_LIVE` | Live train running status & actual station departure/arrival | `NTES_LIVE_API_KEY`, `NTES_BASE_URL` | Demo Fallback (`DEMO_SIMULATED`) |
| `PNR_ENQUIRY` | Official Indian Railways 10-digit PNR enquiry | `PNR_API_KEY` | DB + Sample `1234567890` (`INTEGRATION_READY_DEMO`) |
| `IRCTC_BOOKING` | Authorized IRCTC B2B ticket booking & seat availability | `IRCTC_API_KEY`, `IRCTC_PARTNER_ID`, `PAYMENT_GATEWAY_KEY` | Demo Sandbox Confirmation (`PENDING_PROVIDER` → `CONFIRMED`) |
| `MAPS_ROUTING` | Station coordinates & live traffic-aware travel time | `MAPS_PROVIDER`, `GOOGLE_MAPS_API_KEY` or `MAPBOX_ACCESS_TOKEN` | OpenStreetMap / Haversine Approximation |
| `PUSH_NOTIFICATIONS` | Mobile/Web Push, SMTP Email & SMS OTP/Alerts | `FCM_PROJECT_ID`, `SMTP_HOST`, `SMS_PROVIDER_API_KEY` | In-App Real-Time SSE/WS + Sandbox OTP |
| `ECATERING` | Official IRCTC eCatering partner catalog & dispatch | `ECATERING_API_KEY` | Demo Station Partners (`INTEGRATION_READY_DEMO`) |

## Known Limitations & Future Improvements
1. **Official Railway Credentials:** Official NTES/CRIS/IRCTC APIs require government/B2B partner authorization; until supplied, live telemetry and ticketing operate in transparent demo/sandbox modes.
2. **Indoor Station CAD Maps:** Detailed indoor station layouts for all 7,000+ Indian stations require verified station GIS datasets; current indoor routing uses schematic graphs explicitly tagged `isApproximate: true`.
3. **Redis Scaling:** When scaling to multiple backend instances, set `REDIS_URL` and replace the in-memory `RealtimeHub` pub/sub and `node-cron` single-node worker with a Redis-backed BullMQ queue + Redis adapter.
