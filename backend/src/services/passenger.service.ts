import { ForbiddenError, NotFoundError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { dispatchNotification } from '../integrations/notification.adapter';

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export const passengerService = {
  async getDashboardOverview(userId: string) {
    const today = new Date().toISOString().slice(0, 10);

    const [journeys, notifications, bookings, savedStations, savedPassengers, locationPref, notifPref] =
      await Promise.all([
        prisma.journeyRecord.findMany({
          where: { userId },
          include: {
            train: true,
            boardingStation: true,
            booking: true,
            reminderSchedules: { orderBy: { offsetMinutes: 'desc' } },
          },
          orderBy: { journeyDate: 'asc' },
        }),
        prisma.notification.findMany({
          where: { OR: [{ userId }, { userId: null }] },
          orderBy: { createdAt: 'desc' },
          take: 15,
        }),
        prisma.booking.findMany({
          where: { userId },
          include: { train: true, sourceStation: true, destinationStation: true },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
        prisma.savedStation.findMany({ where: { userId }, include: { station: true } }),
        prisma.savedPassenger.findMany({ where: { userId } }),
        prisma.locationPermissionRecord.findFirst({ where: { userId }, orderBy: { updatedAt: 'desc' } }),
        prisma.notificationPreference.findUnique({ where: { userId } }),
      ]);

    const upcomingJourneys = journeys.filter((j) => j.status !== 'COMPLETED' && j.status !== 'CANCELLED' && j.journeyDate >= today);
    const previousJourneys = journeys.filter((j) => j.status === 'COMPLETED' || j.journeyDate < today);

    return {
      upcomingJourney: upcomingJourneys[0] ?? null,
      upcomingJourneys,
      previousJourneys,
      recentBookings: bookings,
      notifications,
      unreadCount: notifications.filter((n) => !n.isRead && n.userId === userId).length,
      savedStations,
      savedPassengers,
      locationPermission: locationPref,
      notificationPreferences: notifPref,
    };
  },

  async updateProfile(
    userId: string,
    input: {
      fullName?: string;
      phone?: string;
      gender?: string;
      preferredLanguage?: string;
      accessibilityNeeds?: string;
      homeStationCode?: string;
      emergencyContact?: string;
    }
  ) {
    if (input.fullName || input.phone) {
      await prisma.user.update({
        where: { id: userId },
        data: {
          ...(input.fullName ? { fullName: input.fullName } : {}),
          ...(input.phone ? { phone: input.phone } : {}),
        },
      });
    }

    await prisma.userProfile.upsert({
      where: { userId },
      update: {
        ...(input.gender !== undefined ? { gender: input.gender } : {}),
        ...(input.preferredLanguage !== undefined ? { preferredLanguage: input.preferredLanguage } : {}),
        ...(input.accessibilityNeeds !== undefined ? { accessibilityNeeds: input.accessibilityNeeds } : {}),
        ...(input.homeStationCode !== undefined ? { homeStationCode: input.homeStationCode } : {}),
        ...(input.emergencyContact !== undefined ? { emergencyContact: input.emergencyContact } : {}),
      },
      create: {
        userId,
        gender: input.gender,
        preferredLanguage: input.preferredLanguage || 'en',
        accessibilityNeeds: input.accessibilityNeeds || 'NONE',
        homeStationCode: input.homeStationCode || 'NDLS',
        emergencyContact: input.emergencyContact,
      },
    });

    return prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        phone: true,
        fullName: true,
        profile: true,
      },
    });
  },

  async addJourney(
    userId: string,
    input: {
      trainNumber: string;
      boardingStationCode: string;
      journeyDate: string;
      coachNumber?: string;
      seatNumber?: string;
    }
  ) {
    const train = await prisma.train.findUnique({
      where: { trainNumber: input.trainNumber },
      include: { routes: { include: { station: true } } },
    });
    if (!train) throw new NotFoundError(`Train ${input.trainNumber} not found`);

    const stop = train.routes.find((r) => r.station.code === input.boardingStationCode.toUpperCase());
    if (!stop) throw new NotFoundError(`Station ${input.boardingStationCode} is not on train ${input.trainNumber}`);

    const depTime = stop.departureTime || stop.arrivalTime || '06:00';
    const pref = await prisma.notificationPreference.findUnique({ where: { userId } });
    const offsets = (pref?.reminderIntervals || '60,40,20,15,5')
      .split(',')
      .map((n) => parseInt(n.trim(), 10))
      .filter((n) => !Number.isNaN(n) && n > 0);

    const journey = await prisma.journeyRecord.create({
      data: {
        userId,
        trainId: train.id,
        boardingStationId: stop.stationId,
        journeyDate: input.journeyDate,
        scheduledDeparture: depTime,
        coachNumber: input.coachNumber || null,
        seatNumber: input.seatNumber || null,
        platformNumber: stop.defaultPlatform || null,
        status: 'UPCOMING',
      },
      include: { train: true, boardingStation: true },
    });

    const depDate = new Date(`${input.journeyDate}T${depTime}:00+05:30`);
    for (const offset of offsets) {
      await prisma.reminderSchedule.create({
        data: {
          userId,
          journeyId: journey.id,
          offsetMinutes: offset,
          scheduledTriggerAt: new Date(depDate.getTime() - offset * 60000),
          status: 'PENDING',
        },
      });
    }

    return journey;
  },

  async evaluateSmartReminder(
    userId: string,
    journeyId: string,
    input: { latitude: number; longitude: number }
  ) {
    const journey = await prisma.journeyRecord.findUnique({
      where: { id: journeyId },
      include: { train: true, boardingStation: true },
    });
    if (!journey) throw new NotFoundError('Journey not found');
    if (journey.userId !== userId) throw new ForbiddenError();

    const distanceKm = haversineKm(
      input.latitude,
      input.longitude,
      journey.boardingStation.latitude,
      journey.boardingStation.longitude
    );

    const estimatedTravelMin = Math.max(3, Math.round((distanceKm / 22) * 60)); // ~22 km/h urban avg
    const stationWalkMin = journey.boardingStation.isJunction ? 10 : 6;
    const bufferMinutes = 15;
    const totalNeededMin = estimatedTravelMin + stationWalkMin + bufferMinutes;

    const depDate = new Date(`${journey.journeyDate}T${journey.scheduledDeparture}:00+05:30`);
    const latestLoc = await prisma.trainLocation.findFirst({
      where: { trainId: journey.trainId },
      orderBy: { reportedAt: 'desc' },
    });
    const delayMin = latestLoc?.delayMinutes ?? 0;
    const effectiveDep = new Date(depDate.getTime() + delayMin * 60000);
    const minutesUntilDep = Math.round((effectiveDep.getTime() - Date.now()) / 60000);

    let riskLevel: 'ON_TIME' | 'LEAVE_SOON' | 'CRITICAL' | 'AT_STATION' = 'ON_TIME';
    let recommendation = 'You have sufficient time before departure.';

    if (distanceKm <= 0.4) {
      riskLevel = 'AT_STATION';
      recommendation = `You have reached ${journey.boardingStation.name}. Proceed to Platform ${journey.platformNumber || 'check board'}${journey.coachNumber ? ` (Coach ${journey.coachNumber})` : ''}.`;
    } else if (minutesUntilDep <= totalNeededMin) {
      riskLevel = 'CRITICAL';
      recommendation = `Leave immediately! Estimated travel (${estimatedTravelMin} min) + station walk (${stationWalkMin} min) + buffer (${bufferMinutes} min) = ${totalNeededMin} min.`;
    } else if (minutesUntilDep <= totalNeededMin + 20) {
      riskLevel = 'LEAVE_SOON';
      recommendation = `Your train is approaching. Please start moving towards ${journey.boardingStation.name}.`;
    }

    await prisma.journeyTracking.create({
      data: {
        journeyId: journey.id,
        userLatitude: input.latitude,
        userLongitude: input.longitude,
        distanceToStationKm: distanceKm,
        estimatedTravelMin,
        stationWalkMin,
        bufferMinutes,
        riskLevel,
      },
    });

    if (riskLevel === 'CRITICAL' || riskLevel === 'AT_STATION') {
      await dispatchNotification({
        userId,
        journeyId: journey.id,
        type: 'REMINDER',
        title: riskLevel === 'AT_STATION' ? 'Station Arrival Detected' : 'Critical Departure Alert',
        message: recommendation,
        dedupeKey: `smart-eval-${journey.id}-${riskLevel}-${new Date().toISOString().slice(0, 13)}`,
      });
    }

    return {
      journeyId: journey.id,
      stationCode: journey.boardingStation.code,
      distanceToStationKm: distanceKm,
      estimatedTravelMin,
      stationWalkMin,
      bufferMinutes,
      totalNeededMin,
      minutesUntilEffectiveDeparture: minutesUntilDep,
      currentTrainDelayMin: delayMin,
      riskLevel,
      recommendation,
      note: 'Travel estimate uses straight-line distance approximation unless GOOGLE_MAPS_API_KEY is configured for live traffic.',
    };
  },

  async updateReminderPreferences(
    userId: string,
    input: {
      enableInApp?: boolean;
      enableWebPush?: boolean;
      enableEmail?: boolean;
      enableSms?: boolean;
      platformChangeAlert?: boolean;
      delayAlert?: boolean;
      boardingReminder?: boolean;
      reminderIntervals?: number[];
      quietHoursStart?: string | null;
      quietHoursEnd?: string | null;
    }
  ) {
    const intervalsStr = input.reminderIntervals
      ? input.reminderIntervals.filter((n) => n > 0 && n <= 1440).join(',')
      : undefined;

    const updated = await prisma.notificationPreference.upsert({
      where: { userId },
      update: {
        ...(input.enableInApp !== undefined ? { enableInApp: input.enableInApp } : {}),
        ...(input.enableWebPush !== undefined ? { enableWebPush: input.enableWebPush } : {}),
        ...(input.enableEmail !== undefined ? { enableEmail: input.enableEmail } : {}),
        ...(input.enableSms !== undefined ? { enableSms: input.enableSms } : {}),
        ...(input.platformChangeAlert !== undefined ? { platformChangeAlert: input.platformChangeAlert } : {}),
        ...(input.delayAlert !== undefined ? { delayAlert: input.delayAlert } : {}),
        ...(input.boardingReminder !== undefined ? { boardingReminder: input.boardingReminder } : {}),
        ...(intervalsStr !== undefined ? { reminderIntervals: intervalsStr } : {}),
        ...(input.quietHoursStart !== undefined ? { quietHoursStart: input.quietHoursStart } : {}),
        ...(input.quietHoursEnd !== undefined ? { quietHoursEnd: input.quietHoursEnd } : {}),
      },
      create: {
        userId,
        reminderIntervals: intervalsStr || '60,40,20,15,5',
      },
    });

    return updated;
  },

  async updateLocationPermission(
    userId: string,
    input: {
      permissionState: 'NOT_ASKED' | 'GRANTED' | 'DENIED' | 'MANUAL_ONLY';
      purposeAccepted: boolean;
      manualCity?: string;
      manualLatitude?: number;
      manualLongitude?: number;
      retentionDays?: number;
    }
  ) {
    const existing = await prisma.locationPermissionRecord.findFirst({ where: { userId } });
    if (existing) {
      return prisma.locationPermissionRecord.update({
        where: { id: existing.id },
        data: input,
      });
    }
    return prisma.locationPermissionRecord.create({
      data: { userId, ...input },
    });
  },

  async listNotifications(userId: string) {
    return prisma.notification.findMany({
      where: { OR: [{ userId }, { userId: null }] },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  },

  async markNotificationRead(userId: string, notificationId: string) {
    const notif = await prisma.notification.findUnique({ where: { id: notificationId } });
    if (!notif) throw new NotFoundError('Notification not found');
    if (notif.userId && notif.userId !== userId) throw new ForbiddenError();

    return prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });
  },

  async saveStation(userId: string, stationCode: string, label?: string) {
    const station = await prisma.station.findUnique({ where: { code: stationCode.toUpperCase() } });
    if (!station) throw new NotFoundError('Station not found');

    return prisma.savedStation.upsert({
      where: { userId_stationId: { userId, stationId: station.id } },
      update: { label },
      create: { userId, stationId: station.id, label },
      include: { station: true },
    });
  },

  async deleteSavedStation(userId: string, savedId: string) {
    const item = await prisma.savedStation.findUnique({ where: { id: savedId } });
    if (!item) throw new NotFoundError('Saved station not found');
    if (item.userId !== userId) throw new ForbiddenError();
    await prisma.savedStation.delete({ where: { id: savedId } });
    return { deleted: true };
  },

  async addSavedPassenger(
    userId: string,
    input: { fullName: string; age: number; gender: 'M' | 'F' | 'O'; berthPreference?: string }
  ) {
    return prisma.savedPassenger.create({
      data: { userId, ...input },
    });
  },

  async deleteSavedPassenger(userId: string, savedId: string) {
    const item = await prisma.savedPassenger.findUnique({ where: { id: savedId } });
    if (!item) throw new NotFoundError('Saved passenger not found');
    if (item.userId !== userId) throw new ForbiddenError();
    await prisma.savedPassenger.delete({ where: { id: savedId } });
    return { deleted: true };
  },
};
