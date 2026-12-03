import { BadRequestError, NotFoundError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { dispatchNotification } from '../integrations/notification.adapter';
import { realtimeHub } from '../services/realtime.hub';

async function recordAudit(
  adminUserId: string,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
  ipAddress?: string
) {
  return prisma.adminAuditLog.create({
    data: {
      adminUserId,
      action,
      entityType,
      entityId,
      summary,
      ipAddress: ipAddress || null,
    },
  });
}

export const adminService = {
  async getDashboardOverview() {
    const [
      usersCount,
      trainsCount,
      stationsCount,
      activeJourneysCount,
      bookingsCount,
      pendingRemindersCount,
      openTicketsCount,
      integrations,
      recentAudits,
      recentBookings,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.train.count({ where: { isActive: true } }),
      prisma.station.count({ where: { isActive: true } }),
      prisma.journeyRecord.count({ where: { status: { in: ['UPCOMING', 'BOARDING_SOON', 'TRAIN_APPROACHING', 'JOURNEY_STARTED'] } } }),
      prisma.booking.count(),
      prisma.reminderSchedule.count({ where: { status: 'PENDING' } }),
      prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      prisma.aPIIntegration.findMany({ orderBy: { code: 'asc' } }),
      prisma.adminAuditLog.findMany({
        include: { adminUser: { select: { fullName: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      prisma.booking.findMany({
        include: { train: true, user: { select: { email: true, fullName: true } } },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

    return {
      metrics: {
        registeredUsers: usersCount,
        configuredTrains: trainsCount,
        configuredStations: stationsCount,
        activeJourneys: activeJourneysCount,
        totalBookings: bookingsCount,
        pendingNotifications: pendingRemindersCount,
        openSupportTickets: openTicketsCount,
        systemHealth: 'HEALTHY',
      },
      integrations,
      recentAudits,
      recentBookings,
    };
  },

  async listTrains() {
    return prisma.train.findMany({
      include: {
        sourceStation: true,
        destinationStation: true,
        routes: { include: { station: true }, orderBy: { stopSequence: 'asc' } },
        runningDays: true,
        schedules: true,
        coachFormations: { include: { coaches: { orderBy: { sequenceOrder: 'asc' } } } },
      },
      orderBy: { trainNumber: 'asc' },
    });
  },

  async createTrain(
    adminUserId: string,
    input: {
      trainNumber: string;
      name: string;
      category: string;
      sourceStationCode: string;
      destinationStationCode: string;
      totalDistanceKm: number;
      durationMinutes: number;
      availableClasses: string;
      departureTime: string;
      arrivalTime: string;
    },
    ip?: string
  ) {
    const src = await prisma.station.findUnique({ where: { code: input.sourceStationCode.toUpperCase() } });
    const dest = await prisma.station.findUnique({ where: { code: input.destinationStationCode.toUpperCase() } });
    if (!src || !dest) throw new BadRequestError('Source or destination station code not found');
    if (src.id === dest.id) throw new BadRequestError('Source and destination cannot be identical');

    const train = await prisma.$transaction(async (tx) => {
      const created = await tx.train.create({
        data: {
          trainNumber: input.trainNumber,
          name: input.name,
          category: input.category,
          sourceStationId: src.id,
          destinationStationId: dest.id,
          totalDistanceKm: input.totalDistanceKm,
          durationMinutes: input.durationMinutes,
          availableClasses: input.availableClasses,
          dataSource: 'ADMIN_CONFIGURED',
        },
      });

      await tx.trainRoute.createMany({
        data: [
          {
            trainId: created.id,
            stationId: src.id,
            stopSequence: 1,
            departureTime: input.departureTime,
            haltMinutes: 0,
            dayNumber: 1,
            distanceFromSrcKm: 0,
            defaultPlatform: '1',
          },
          {
            trainId: created.id,
            stationId: dest.id,
            stopSequence: 2,
            arrivalTime: input.arrivalTime,
            haltMinutes: 0,
            dayNumber: 1,
            distanceFromSrcKm: input.totalDistanceKm,
            defaultPlatform: '1',
          },
        ],
      });

      for (const day of ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']) {
        await tx.trainRunningDay.create({ data: { trainId: created.id, dayOfWeek: day, runs: true } });
      }

      await tx.trainSchedule.create({
        data: {
          trainId: created.id,
          effectiveFrom: new Date(),
          departureTime: input.departureTime,
          arrivalTime: input.arrivalTime,
        },
      });

      return created;
    });

    await recordAudit(
      adminUserId,
      'CREATE_TRAIN',
      'Train',
      train.id,
      `Created train ${train.trainNumber} (${train.name})`,
      ip
    );

    return train;
  },

  async updateTrain(
    adminUserId: string,
    trainId: string,
    input: { name?: string; category?: string; availableClasses?: string; isActive?: boolean; durationMinutes?: number },
    ip?: string
  ) {
    const existing = await prisma.train.findUnique({ where: { id: trainId } });
    if (!existing) throw new NotFoundError('Train not found');

    const updated = await prisma.train.update({
      where: { id: trainId },
      data: input,
    });

    await recordAudit(
      adminUserId,
      'UPDATE_TRAIN',
      'Train',
      trainId,
      `Updated train ${updated.trainNumber}`,
      ip
    );

    return updated;
  },

  async upsertRouteStop(
    adminUserId: string,
    trainId: string,
    input: {
      stationCode: string;
      stopSequence: number;
      arrivalTime?: string;
      departureTime?: string;
      haltMinutes?: number;
      dayNumber?: number;
      distanceFromSrcKm: number;
      defaultPlatform?: string;
    },
    ip?: string
  ) {
    const station = await prisma.station.findUnique({ where: { code: input.stationCode.toUpperCase() } });
    if (!station) throw new NotFoundError('Station not found');

    const route = await prisma.trainRoute.upsert({
      where: { trainId_stationId: { trainId, stationId: station.id } },
      update: {
        stopSequence: input.stopSequence,
        arrivalTime: input.arrivalTime ?? null,
        departureTime: input.departureTime ?? null,
        haltMinutes: input.haltMinutes ?? 2,
        dayNumber: input.dayNumber ?? 1,
        distanceFromSrcKm: input.distanceFromSrcKm,
        defaultPlatform: input.defaultPlatform ?? '1',
      },
      create: {
        trainId,
        stationId: station.id,
        stopSequence: input.stopSequence,
        arrivalTime: input.arrivalTime ?? null,
        departureTime: input.departureTime ?? null,
        haltMinutes: input.haltMinutes ?? 2,
        dayNumber: input.dayNumber ?? 1,
        distanceFromSrcKm: input.distanceFromSrcKm,
        defaultPlatform: input.defaultPlatform ?? '1',
      },
    });

    await recordAudit(adminUserId, 'UPDATE_ROUTE', 'TrainRoute', route.id, `Updated stop ${station.code} on train ${trainId}`, ip);
    return route;
  },

  async listStations() {
    return prisma.station.findMany({
      include: { platforms: true, facilities: true },
      orderBy: { code: 'asc' },
    });
  },

  async createStation(
    adminUserId: string,
    input: {
      code: string;
      name: string;
      city: string;
      state: string;
      zone?: string;
      latitude: number;
      longitude: number;
      totalPlatforms: number;
      isJunction?: boolean;
    },
    ip?: string
  ) {
    const station = await prisma.station.create({
      data: {
        ...input,
        code: input.code.toUpperCase(),
        dataSource: 'ADMIN_CONFIGURED',
      },
    });

    await recordAudit(adminUserId, 'CREATE_STATION', 'Station', station.id, `Created station ${station.code}`, ip);
    return station;
  },

  async updateStation(
    adminUserId: string,
    stationId: string,
    input: { name?: string; city?: string; state?: string; totalPlatforms?: number; isActive?: boolean; hasDetailedMap?: boolean },
    ip?: string
  ) {
    const station = await prisma.station.update({
      where: { id: stationId },
      data: input,
    });
    await recordAudit(adminUserId, 'UPDATE_STATION', 'Station', stationId, `Updated station ${station.code}`, ip);
    return station;
  },

  async upsertPlatform(
    adminUserId: string,
    stationId: string,
    input: {
      platformNumber: string;
      lengthMeters?: number;
      directionLabel?: string;
      isAccessible?: boolean;
      hasEscalator?: boolean;
      hasLift?: boolean;
      notes?: string;
    },
    ip?: string
  ) {
    const station = await prisma.station.findUnique({ where: { id: stationId } });
    if (!station) throw new NotFoundError('Station not found');

    const platform = await prisma.stationPlatform.upsert({
      where: { stationId_platformNumber: { stationId, platformNumber: input.platformNumber } },
      update: input,
      create: { stationId, ...input },
    });

    await recordAudit(
      adminUserId,
      'UPSERT_PLATFORM',
      'StationPlatform',
      platform.id,
      `Configured Platform ${platform.platformNumber} at ${station.code}`,
      ip
    );
    return platform;
  },

  async publishPlatformChange(
    adminUserId: string,
    input: { trainNumber: string; stationCode: string; newPlatform: string; reason?: string },
    ip?: string
  ) {
    const train = await prisma.train.findUnique({ where: { trainNumber: input.trainNumber } });
    const station = await prisma.station.findUnique({ where: { code: input.stationCode.toUpperCase() } });
    if (!train || !station) throw new NotFoundError('Train or Station not found');

    await prisma.trainRoute.updateMany({
      where: { trainId: train.id, stationId: station.id },
      data: { defaultPlatform: input.newPlatform },
    });

    await prisma.coachStoppingPosition.updateMany({
      where: { stationId: station.id, coach: { formation: { trainId: train.id } } },
      data: { platformNumber: input.newPlatform, lastUpdatedAt: new Date() },
    });

    const affectedJourneys = await prisma.journeyRecord.findMany({
      where: { trainId: train.id, boardingStationId: station.id, status: { notIn: ['COMPLETED', 'CANCELLED'] } },
    });

    for (const j of affectedJourneys) {
      await prisma.journeyRecord.update({
        where: { id: j.id },
        data: { platformNumber: input.newPlatform },
      });

      await dispatchNotification({
        userId: j.userId,
        journeyId: j.id,
        type: 'PLATFORM_CHANGE',
        title: `Platform Change Alert: ${train.trainNumber} at ${station.code}`,
        message: `Important: Your train's platform at ${station.name} has changed to Platform ${input.newPlatform}. ${input.reason || 'Please check station signage.'}`,
        channels: ['IN_APP', 'WEB_PUSH'],
      });
    }

    realtimeHub.broadcastTrainUpdate(train.trainNumber, {
      event: 'PLATFORM_CHANGE',
      stationCode: station.code,
      newPlatform: input.newPlatform,
    });

    await recordAudit(
      adminUserId,
      'PUBLISH_PLATFORM_CHANGE',
      'TrainRoute',
      train.id,
      `Changed ${train.trainNumber} platform at ${station.code} to PF ${input.newPlatform} (${affectedJourneys.length} journeys notified)`,
      ip
    );

    return { updatedJourneys: affectedJourneys.length, newPlatform: input.newPlatform };
  },

  async updateCoachFormation(
    adminUserId: string,
    trainId: string,
    input: {
      rakeDirection?: 'FORWARD' | 'REVERSED';
      coaches: Array<{ coachNumber: string; category: string; totalSeats?: number; zoneLabel?: string; platformNumber?: string }>;
      stationCode?: string;
    },
    ip?: string
  ) {
    const train = await prisma.train.findUnique({ where: { id: trainId } });
    if (!train) throw new NotFoundError('Train not found');

    const station = input.stationCode
      ? await prisma.station.findUnique({ where: { code: input.stationCode.toUpperCase() } })
      : await prisma.station.findUnique({ where: { id: train.sourceStationId } });

    const formation = await prisma.$transaction(async (tx) => {
      await tx.coachFormation.deleteMany({ where: { trainId } });
      const createdFormation = await tx.coachFormation.create({
        data: {
          trainId,
          rakeDirection: input.rakeDirection || 'FORWARD',
          isVerified: true,
          sourceLabel: 'Administrator Verified Formation',
        },
      });

      for (let i = 0; i < input.coaches.length; i++) {
        const c = input.coaches[i];
        const coach = await tx.coach.create({
          data: {
            formationId: createdFormation.id,
            coachNumber: c.coachNumber.toUpperCase(),
            category: c.category,
            sequenceOrder: i + 1,
            totalSeats: c.totalSeats ?? 72,
          },
        });

        if (station) {
          await tx.coachStoppingPosition.create({
            data: {
              coachId: coach.id,
              stationId: station.id,
              platformNumber: c.platformNumber || '1',
              zoneLabel: c.zoneLabel || (i < 3 ? 'Section A' : i < 7 ? 'Section B' : 'Section C'),
              offsetMeters: i * 24 + 20,
              isVerified: true,
            },
          });
        }
      }

      return tx.coachFormation.findUnique({
        where: { id: createdFormation.id },
        include: { coaches: { orderBy: { sequenceOrder: 'asc' }, include: { stoppingPositions: true } } },
      });
    });

    await recordAudit(adminUserId, 'UPDATE_COACH_FORMATION', 'CoachFormation', trainId, `Updated coach formation for ${train.trainNumber}`, ip);
    return formation;
  },

  async publishNotification(
    adminUserId: string,
    input: { title: string; message: string; type: 'ANNOUNCEMENT' | 'DELAY_ALERT' | 'CANCELLATION' | 'PLATFORM_CHANGE'; userId?: string },
    ip?: string
  ) {
    const notif = await dispatchNotification({
      userId: input.userId ?? null,
      type: input.type,
      title: input.title,
      message: input.message,
      channels: ['IN_APP'],
    });

    await recordAudit(adminUserId, 'PUBLISH_NOTIFICATION', 'Notification', notif?.id ?? 'broadcast', `Published ${input.type}: ${input.title}`, ip);
    return notif;
  },

  async listUsers() {
    return prisma.user.findMany({
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        userRoles: { include: { role: true } },
        _count: { select: { bookings: true, journeyRecords: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async updateUserStatus(adminUserId: string, targetUserId: string, status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED', ip?: string) {
    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: { status },
      select: { id: true, email: true, status: true },
    });
    await recordAudit(adminUserId, 'UPDATE_USER_STATUS', 'User', targetUserId, `Changed user status to ${status}`, ip);
    return updated;
  },

  async listSupportTickets() {
    return prisma.supportTicket.findMany({
      include: { user: { select: { fullName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    });
  },

  async updateSupportTicket(adminUserId: string, ticketId: string, input: { status: string; adminReply?: string }, ip?: string) {
    const updated = await prisma.supportTicket.update({
      where: { id: ticketId },
      data: input,
    });
    await recordAudit(adminUserId, 'UPDATE_SUPPORT_TICKET', 'SupportTicket', ticketId, `Ticket marked ${input.status}`, ip);
    return updated;
  },

  async listIntegrationsAndLogs() {
    const [integrations, logs, auditLogs] = await Promise.all([
      prisma.aPIIntegration.findMany({ orderBy: { code: 'asc' } }),
      prisma.integrationLog.findMany({ include: { integration: true }, orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.adminAuditLog.findMany({ include: { adminUser: { select: { fullName: true, email: true } } }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);

    return { integrations, integrationLogs: logs, auditLogs };
  },

  async listFoodPartnersAdmin() {
    return prisma.foodPartner.findMany({
      include: { station: true, menuItems: true, _count: { select: { orders: true } } },
    });
  },

  async toggleFoodPartner(adminUserId: string, partnerId: string, isActive: boolean, ip?: string) {
    const updated = await prisma.foodPartner.update({
      where: { id: partnerId },
      data: { isActive },
    });
    await recordAudit(adminUserId, 'TOGGLE_FOOD_PARTNER', 'FoodPartner', partnerId, `Set ${updated.name} active=${isActive}`, ip);
    return updated;
  },
};
