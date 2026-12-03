import crypto from 'crypto';
import { integrationAvailability } from '../config/env';
import { BadRequestError, ForbiddenError, NotFoundError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { fetchPnrStatus } from '../integrations/railway.adapter';
import { dispatchNotification } from '../integrations/notification.adapter';

const CLASS_MULTIPLIERS: Record<string, number> = {
  '1A': 2.6,
  '2A': 1.55,
  '3A': 1.05,
  EC: 2.1,
  CC: 1.15,
  SL: 0.42,
  '2S': 0.25,
};

export const bookingService = {
  async lookupPnr(pnrNumber: string) {
    if (!/^\d{10}$/.test(pnrNumber)) {
      throw new BadRequestError('PNR number must be exactly 10 digits', 'INVALID_PNR');
    }

    const result = await fetchPnrStatus(pnrNumber);
    if (!result) {
      throw new NotFoundError(
        'PNR record not found. For external Indian Railways PNRs, configure PNR_API_KEY (or try sample PNR 1234567890).',
        'PNR_NOT_FOUND'
      );
    }

    return result;
  },

  async initiateBooking(
    userId: string,
    input: {
      trainIdOrNumber: string;
      sourceCode: string;
      destinationCode: string;
      journeyDate: string;
      travelClass: string;
      quota?: string;
      idempotencyKey?: string;
      passengers: Array<{ name: string; age: number; gender: 'M' | 'F' | 'O'; berthPreference?: string }>;
    }
  ) {
    if (input.idempotencyKey) {
      const existing = await prisma.booking.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: { passengers: true, train: true, sourceStation: true, destinationStation: true },
      });
      if (existing) {
        if (existing.userId !== userId) throw new ForbiddenError();
        return existing;
      }
    }

    const train = await prisma.train.findFirst({
      where: { OR: [{ id: input.trainIdOrNumber }, { trainNumber: input.trainIdOrNumber }] },
      include: { routes: { include: { station: true }, orderBy: { stopSequence: 'asc' } } },
    });
    if (!train) throw new NotFoundError('Train not found', 'TRAIN_NOT_FOUND');

    const srcStop = train.routes.find((r) => r.station.code === input.sourceCode.toUpperCase());
    const destStop = train.routes.find((r) => r.station.code === input.destinationCode.toUpperCase());
    if (!srcStop || !destStop || srcStop.stopSequence >= destStop.stopSequence) {
      throw new BadRequestError('Invalid boarding and destination station combination for this train', 'INVALID_ROUTE');
    }

    const classes = train.availableClasses.split(',').map((c) => c.trim());
    if (!classes.includes(input.travelClass)) {
      throw new BadRequestError(`Travel class ${input.travelClass} is not available on this train`, 'INVALID_CLASS');
    }

    const dist = Math.max(50, destStop.distanceFromSrcKm - srcStop.distanceFromSrcKm);
    const mult = CLASS_MULTIPLIERS[input.travelClass] ?? 1.0;
    const perPassengerFare = Math.round(dist * train.baseFarePerKm * mult);
    const totalFare = perPassengerFare * input.passengers.length;

    const bookingReference = `RS-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
    const isLiveProvider = integrationAvailability.irctcBooking && integrationAvailability.paymentGateway;

    const booking = await prisma.$transaction(async (tx) => {
      const created = await tx.booking.create({
        data: {
          bookingReference,
          userId,
          trainId: train.id,
          sourceStationId: srcStop.stationId,
          destinationStationId: destStop.stationId,
          journeyDate: input.journeyDate,
          travelClass: input.travelClass,
          quota: input.quota || 'GN',
          totalFare,
          // Never mark CONFIRMED until authorized provider confirms
          status: 'PENDING_PROVIDER',
          paymentStatus: 'PENDING',
          providerName: isLiveProvider ? 'IRCTC_AUTHORIZED_API' : 'IRCTC_AUTHORIZED_ADAPTER',
          providerMode: isLiveProvider ? 'LIVE_PROVIDER' : 'INTEGRATION_READY_DEMO',
          idempotencyKey: input.idempotencyKey || null,
          passengers: {
            create: input.passengers.map((p) => ({
              name: p.name,
              age: p.age,
              gender: p.gender,
              berthPreference: p.berthPreference || 'NONE',
              currentStatus: 'PENDING',
            })),
          },
          paymentReferences: {
            create: {
              gatewayName: isLiveProvider ? 'IRCTC_PG_ADAPTER' : 'DEMO_SANDBOX',
              transactionRef: `PAY-${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
              amount: totalFare,
              status: 'PENDING',
            },
          },
        },
        include: {
          train: true,
          sourceStation: true,
          destinationStation: true,
          passengers: true,
          paymentReferences: true,
        },
      });

      return created;
    });

    return {
      booking,
      requiresProviderConfirmation: true,
      integrationNotice: isLiveProvider
        ? 'Proceed to authorized payment & IRCTC confirmation.'
        : 'IRCTC_API_KEY / PAYMENT_GATEWAY_KEY not configured. Booking created in PENDING_PROVIDER state; use Demo Sandbox Confirmation to simulate provider approval.',
    };
  },

  async confirmDemoBooking(userId: string, bookingId: string, outcome: 'CONFIRMED' | 'FAILED') {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { passengers: true, train: true, sourceStation: true, paymentReferences: true },
    });

    if (!booking) throw new NotFoundError('Booking not found');
    if (booking.userId !== userId) throw new ForbiddenError('Cannot modify another passenger booking');

    if (booking.providerMode === 'LIVE_PROVIDER') {
      throw new BadRequestError('Live provider bookings can only be confirmed via provider webhook', 'LIVE_PROVIDER_ONLY');
    }

    if (booking.status === 'CONFIRMED' || booking.status === 'CANCELLED') {
      return booking;
    }

    if (outcome === 'FAILED') {
      const updated = await prisma.$transaction(async (tx) => {
        if (booking.paymentReferences[0]) {
          await tx.paymentReference.update({
            where: { id: booking.paymentReferences[0].id },
            data: { status: 'FAILED', failureReason: 'Simulated payment decline in sandbox' },
          });
        }
        return tx.booking.update({
          where: { id: booking.id },
          data: { status: 'FAILED', paymentStatus: 'FAILED' },
          include: { passengers: true, train: true, sourceStation: true, destinationStation: true },
        });
      });
      return updated;
    }

    // Confirm in Demo Sandbox + create JourneyRecord + ReminderSchedules
    const pnrNumber = String(crypto.randomInt(2000000000, 8999999999));
    const defaultCoach = booking.travelClass === '1A' ? 'H1' : booking.travelClass === '2A' ? 'A1' : booking.travelClass === 'SL' ? 'S1' : 'B2';

    const srcRoute = await prisma.trainRoute.findFirst({
      where: { trainId: booking.trainId, stationId: booking.sourceStationId },
    });

    const result = await prisma.$transaction(async (tx) => {
      if (booking.paymentReferences[0]) {
        await tx.paymentReference.update({
          where: { id: booking.paymentReferences[0].id },
          data: { status: 'CAPTURED' },
        });
      }

      for (let i = 0; i < booking.passengers.length; i++) {
        await tx.bookingPassenger.update({
          where: { id: booking.passengers[i].id },
          data: {
            assignedCoach: defaultCoach,
            assignedSeat: String(21 + i),
            currentStatus: 'CNF',
          },
        });
      }

      const confirmed = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: 'CONFIRMED',
          paymentStatus: 'PAID',
          pnrNumber,
          providerRef: `SANDBOX-CNF-${crypto.randomInt(1000, 9999)}`,
        },
        include: { passengers: true, train: true, sourceStation: true, destinationStation: true },
      });

      const depTime = srcRoute?.departureTime || '16:50';
      const journey = await tx.journeyRecord.create({
        data: {
          userId,
          bookingId: confirmed.id,
          trainId: booking.trainId,
          boardingStationId: booking.sourceStationId,
          journeyDate: booking.journeyDate,
          scheduledDeparture: depTime,
          coachNumber: defaultCoach,
          seatNumber: '21',
          platformNumber: srcRoute?.defaultPlatform || '1',
          status: 'UPCOMING',
        },
      });

      const pref = await tx.notificationPreference.findUnique({ where: { userId } });
      const offsets = (pref?.reminderIntervals || '60,40,20,15,5')
        .split(',')
        .map((n) => parseInt(n.trim(), 10))
        .filter((n) => !Number.isNaN(n) && n > 0);

      const depDateTime = new Date(`${booking.journeyDate}T${depTime}:00+05:30`);
      for (const offset of offsets) {
        await tx.reminderSchedule.create({
          data: {
            userId,
            journeyId: journey.id,
            offsetMinutes: offset,
            scheduledTriggerAt: new Date(depDateTime.getTime() - offset * 60000),
            status: 'PENDING',
          },
        });
      }

      return confirmed;
    });

    await dispatchNotification({
      userId,
      type: 'BOOKING',
      title: `Demo Booking Confirmed: ${booking.train.trainNumber} (${booking.bookingReference})`,
      message: `PNR ${pnrNumber} confirmed in Sandbox Demo Mode. Coach ${defaultCoach} from ${booking.sourceStation.code}.`,
      dedupeKey: `booking-cnf-${booking.id}`,
    });

    return result;
  },

  async listUserBookings(userId: string) {
    const bookings = await prisma.booking.findMany({
      where: { userId },
      include: {
        train: true,
        sourceStation: true,
        destinationStation: true,
        passengers: true,
        paymentReferences: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const today = new Date().toISOString().slice(0, 10);
    return {
      all: bookings,
      upcoming: bookings.filter((b) => b.status === 'CONFIRMED' && b.journeyDate >= today),
      completed: bookings.filter((b) => b.status === 'CONFIRMED' && b.journeyDate < today),
      pending: bookings.filter((b) => b.status === 'PENDING_PROVIDER' || b.status === 'INITIATED'),
      cancelled: bookings.filter((b) => b.status === 'CANCELLED' || b.status === 'FAILED'),
    };
  },

  async getBookingById(userId: string, bookingId: string) {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        train: true,
        sourceStation: true,
        destinationStation: true,
        passengers: true,
        paymentReferences: true,
      },
    });
    if (!booking) throw new NotFoundError('Booking not found');
    if (booking.userId !== userId) throw new ForbiddenError('Access denied to this booking');
    return booking;
  },

  async cancelBooking(userId: string, bookingId: string) {
    const booking = await this.getBookingById(userId, bookingId);
    if (booking.status === 'CANCELLED') return booking;

    return prisma.$transaction(async (tx) => {
      await tx.bookingPassenger.updateMany({
        where: { bookingId: booking.id },
        data: { currentStatus: 'CAN' },
      });
      await tx.journeyRecord.updateMany({
        where: { bookingId: booking.id },
        data: { status: 'CANCELLED' },
      });
      await tx.reminderSchedule.updateMany({
        where: { journey: { bookingId: booking.id }, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });
      return tx.booking.update({
        where: { id: booking.id },
        data: {
          status: 'CANCELLED',
          paymentStatus: booking.paymentStatus === 'PAID' ? 'REFUNDED' : booking.paymentStatus,
        },
        include: { passengers: true, train: true, sourceStation: true, destinationStation: true },
      });
    });
  },
};
