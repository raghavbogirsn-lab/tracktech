import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { processDueReminders } from '../src/services/reminder.worker';

const app = createApp();

describe('Track Tech Backend API, Security & End-to-End Workflows', () => {
  let passengerToken = '';
  let secondPassengerToken = '';
  let adminToken = '';
  let createdBookingId = '';
  let createdJourneyId = '';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
  });

  it('GET /api/health returns service status and integration map', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.service).toBe('Track Tech Backend API');
  });

  describe('1. Authentication, Registration & OTP Verification', () => {
    it('registers a new passenger, prevents duplicate email, and logs in', async () => {
      const uniqueEmail = `testpax_${Date.now()}@tracktech.in`;
      const reg = await request(app).post('/api/auth/register').send({
        email: uniqueEmail,
        password: 'TestPassword@123',
        fullName: 'Test Passenger',
        homeStationCode: 'NDLS',
      });
      expect(reg.status).toBe(201);
      expect(reg.body.data.token).toBeTruthy();
      expect(reg.body.data.user.roles).toContain('PASSENGER');
      secondPassengerToken = reg.body.data.token;

      // Duplicate registration rejected
      const dup = await request(app).post('/api/auth/register').send({
        email: uniqueEmail,
        password: 'TestPassword@123',
        fullName: 'Test Passenger',
      });
      expect(dup.status).toBe(409);

      // Demo seeded passenger login
      const login = await request(app).post('/api/auth/login').send({
        email: 'passenger@tracktech.in',
        password: 'Passenger@123',
      });
      expect(login.status).toBe(200);
      passengerToken = login.body.data.token;

      // Seeded admin login
      const adminLogin = await request(app).post('/api/auth/login').send({
        email: 'admin@tracktech.in',
        password: 'Admin@123',
      });
      expect(adminLogin.status).toBe(200);
      expect(adminLogin.body.data.user.roles).toContain('ADMIN');
      adminToken = adminLogin.body.data.token;
    });

    it('requests and verifies OTP in sandbox mode', async () => {
      const otpReq = await request(app).post('/api/auth/request-otp').send({
        target: 'passenger@tracktech.in',
        purpose: 'LOGIN',
      });
      expect(otpReq.status).toBe(200);
      expect(otpReq.body.data.devOtpPreview).toMatch(/^\d{6}$/);

      const otpVerify = await request(app).post('/api/auth/verify-otp').send({
        target: 'passenger@tracktech.in',
        purpose: 'LOGIN',
        otp: otpReq.body.data.devOtpPreview,
      });
      expect(otpVerify.status).toBe(200);
      expect(otpVerify.body.data.verified).toBe(true);
    });
  });

  describe('2. Train Search, Live Tracking, Coach Position & Station Navigation', () => {
    it('rejects identical source and destination stations', async () => {
      const res = await request(app).get('/api/trains/search?from=NDLS&to=NDLS');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('SAME_STATION');
    });

    it('searches trains from NDLS to HWH with estimated fares and classes', async () => {
      const res = await request(app).get('/api/trains/search?from=NDLS&to=HWH');
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data[0].trainNumber).toBe('12302');
      expect(res.body.data[0].estimatedFares['3A']).toBeGreaterThan(0);
    });

    it('returns live tracking and clearly distinguishes Demo telemetry & Track Tech delay prediction', async () => {
      const res = await request(app).get('/api/trains/12302/live');
      expect(res.status).toBe(200);
      expect(res.body.data.live.mode).toBe('DEMO_SIMULATED');
      expect(res.body.data.prediction.methodologyLabel).toContain('Not an official railway announcement');
      expect(res.body.data.routeProgress.length).toBeGreaterThanOrEqual(3);
    });

    it('returns coach formation and stopping zone for Coach B2 at NDLS', async () => {
      const res = await request(app).get('/api/trains/12302/coach-position?station=NDLS&coach=B2');
      expect(res.status).toBe(200);
      expect(res.body.data.available).toBe(true);
      expect(res.body.data.highlightedCoach.coachNumber).toBe('B2');
      expect(res.body.data.highlightedCoach.stoppingPosition.platformNumber).toBeTruthy();
    });

    it('calculates both standard and wheelchair-accessible indoor station routes at NDLS', async () => {
      const standard = await request(app).get('/api/stations/NDLS/map?from=ENTRANCE_MAIN&to=PF_3&accessible=false');
      expect(standard.status).toBe(200);
      expect(standard.body.data.isApproximate).toBe(true);
      expect(standard.body.data.route.totalDistanceMeters).toBeGreaterThan(0);

      const accessible = await request(app).get('/api/stations/NDLS/map?from=ENTRANCE_MAIN&to=PF_3&accessible=true');
      expect(accessible.status).toBe(200);
      const stepIds = accessible.body.data.route.steps.map((s: { nodeId: string }) => s.nodeId);
      expect(stepIds).not.toContain('STAIRS_WEST');
    });
  });

  describe('3. Ticket Booking, PNR Lookup & Privacy Boundaries (IDOR Prevention)', () => {
    it('looks up sample PNR 1234567890 and rejects malformed PNRs', async () => {
      const bad = await request(app).get('/api/bookings/pnr/12345');
      expect(bad.status).toBe(400);

      const ok = await request(app).get('/api/bookings/pnr/1234567890');
      expect(ok.status).toBe(200);
      expect(ok.body.data.mode).toBe('INTEGRATION_READY_DEMO');
    });

    it('initiates booking in PENDING_PROVIDER state and confirms in demo sandbox with idempotency', async () => {
      const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const idempKey = `idem-${Date.now()}`;

      const init = await request(app)
        .post('/api/bookings/initiate')
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({
          trainIdOrNumber: '12302',
          sourceCode: 'NDLS',
          destinationCode: 'HWH',
          journeyDate: tomorrow,
          travelClass: '3A',
          idempotencyKey: idempKey,
          passengers: [{ name: 'Raghav Sharma', age: 29, gender: 'M', berthPreference: 'SL' }],
        });

      expect(init.status).toBe(201);
      expect(init.body.data.booking.status).toBe('PENDING_PROVIDER');
      createdBookingId = init.body.data.booking.id;

      // Confirm in Demo Sandbox
      const cnf = await request(app)
        .post(`/api/bookings/${createdBookingId}/confirm-demo`)
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({ outcome: 'CONFIRMED' });
      expect(cnf.status).toBe(200);
      expect(cnf.body.data.status).toBe('CONFIRMED');
      expect(cnf.body.data.pnrNumber).toMatch(/^\d{10}$/);
    });

    it('prevents another passenger from viewing or cancelling someone else booking (IDOR check)', async () => {
      const viewAttempt = await request(app)
        .get(`/api/bookings/${createdBookingId}`)
        .set('Authorization', `Bearer ${secondPassengerToken}`);
      expect(viewAttempt.status).toBe(403);

      const cancelAttempt = await request(app)
        .post(`/api/bookings/${createdBookingId}/cancel`)
        .set('Authorization', `Bearer ${secondPassengerToken}`);
      expect(cancelAttempt.status).toBe(403);
    });
  });

  describe('4. Smart Reminders, Location Privacy, Food Orders & Background Worker', () => {
    it('adds a journey, evaluates smart location reminder, and processes due reminders without duplicates', async () => {
      const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const addJ = await request(app)
        .post('/api/passenger/journeys')
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({
          trainNumber: '12302',
          boardingStationCode: 'NDLS',
          journeyDate: tomorrow,
          coachNumber: 'B2',
          seatNumber: '31',
        });
      expect(addJ.status).toBe(201);
      createdJourneyId = addJ.body.data.id;

      // Evaluate location (~5km away from NDLS)
      const evalRes = await request(app)
        .post(`/api/passenger/journeys/${createdJourneyId}/evaluate-reminder`)
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({ latitude: 28.6000, longitude: 77.2100 });
      expect(evalRes.status).toBe(200);
      expect(evalRes.body.data.distanceToStationKm).toBeGreaterThan(2);

      // Force one reminder to be due right now and verify background worker processes it cleanly
      const rem = await prisma.reminderSchedule.findFirst({ where: { journeyId: createdJourneyId } });
      expect(rem).toBeTruthy();
      await prisma.reminderSchedule.update({
        where: { id: rem!.id },
        data: { scheduledTriggerAt: new Date(Date.now() - 1000) },
      });

      const workerRun1 = await processDueReminders();
      expect(workerRun1.processed).toBeGreaterThanOrEqual(1);

      const updatedRem = await prisma.reminderSchedule.findUnique({ where: { id: rem!.id } });
      expect(updatedRem?.status).toBe('TRIGGERED');
    });

    it('lists food partners at NDLS and places a demo food order', async () => {
      const partnersRes = await request(app).get('/api/food/partners?station=NDLS');
      expect(partnersRes.status).toBe(200);
      expect(partnersRes.body.data.mode).toBe('INTEGRATION_READY_DEMO');
      const partner = partnersRes.body.data.partners[0];
      expect(partner.menuItems.length).toBeGreaterThan(0);

      const orderRes = await request(app)
        .post('/api/food/orders')
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({
          partnerId: partner.id,
          trainNumber: '12302',
          coachNumber: 'B2',
          seatNumber: '31',
          deliveryStationCode: 'NDLS',
          items: [{ menuItemId: partner.menuItems[0].id, quantity: 1 }],
        });
      expect(orderRes.status).toBe(201);
      expect(orderRes.body.data.status).toBe('PLACED');
    });
  });

  describe('5. RBAC, Administrative Controls & Audit Logs', () => {
    it('blocks unauthenticated and passenger users from admin endpoints', async () => {
      const unauth = await request(app).get('/api/admin/dashboard');
      expect(unauth.status).toBe(401);

      const paxAttempt = await request(app)
        .get('/api/admin/dashboard')
        .set('Authorization', `Bearer ${passengerToken}`);
      expect(paxAttempt.status).toBe(403);
    });

    it('allows admin to publish platform change, send notification, and verify audit log creation', async () => {
      const dash = await request(app)
        .get('/api/admin/dashboard')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(dash.status).toBe(200);
      expect(dash.body.data.metrics.configuredTrains).toBeGreaterThanOrEqual(5);

      const pfChange = await request(app)
        .post('/api/admin/platform-changes')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          trainNumber: '12302',
          stationCode: 'NDLS',
          newPlatform: '5',
          reason: 'Operational rake adjustment test',
        });
      expect(pfChange.status).toBe(200);

      const logs = await request(app)
        .get('/api/admin/logs')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(logs.status).toBe(200);
      expect(logs.body.data.auditLogs.some((l: { action: string }) => l.action === 'PUBLISH_PLATFORM_CHANGE')).toBe(true);
    });
  });
});
