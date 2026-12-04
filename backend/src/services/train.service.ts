import { BadRequestError, NotFoundError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { isSupabaseRestCatalogActive, supabaseCatalog } from '../lib/supabase-catalog';
import { fetchLiveTrainStatus } from '../integrations/railway.adapter';

const CLASS_MULTIPLIERS: Record<string, number> = {
  '1A': 2.6,
  '2A': 1.55,
  '3A': 1.05,
  EC: 2.1,
  CC: 1.15,
  SL: 0.42,
  '2S': 0.25,
};

function hhmmToMinutes(hhmm?: string | null): number {
  if (!hhmm) return 0;
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function addMinutesToHhmm(hhmm: string, addMinutes: number): string {
  const base = hhmmToMinutes(hhmm);
  const total = ((base + addMinutes) % 1440 + 1440) % 1440;
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getDayOfWeekCode(dateStr?: string): string | null {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  const map = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  return map[d.getUTCDay()];
}

export const trainService = {
  async searchTrains(query: {
    from?: string;
    to?: string;
    q?: string;
    date?: string;
    travelClass?: string;
    category?: string;
    departureSlot?: string;
    sortBy?: string;
  }) {
    if (query.from && query.to && query.from.toUpperCase() === query.to.toUpperCase()) {
      throw new BadRequestError('Source and destination stations cannot be the same', 'SAME_STATION');
    }

    const trains = isSupabaseRestCatalogActive()
      ? await supabaseCatalog.getSearchableTrains()
      : await prisma.train.findMany({
          where: { isActive: true },
          include: {
            sourceStation: true,
            destinationStation: true,
            routes: {
              include: { station: true },
              orderBy: { stopSequence: 'asc' },
            },
            runningDays: true,
            locations: {
              orderBy: { reportedAt: 'desc' },
              take: 1,
            },
          },
        });

    const dayCode = getDayOfWeekCode(query.date);
    const fromKey = query.from?.trim().toUpperCase();
    const toKey = query.to?.trim().toUpperCase();
    const textKey = query.q?.trim().toLowerCase();

    let results = trains
      .map((train) => {
        // Check text search (trainNumber or trainName or station)
        if (textKey) {
          const matchesText =
            train.trainNumber.toLowerCase().includes(textKey) ||
            train.name.toLowerCase().includes(textKey) ||
            train.routes.some(
              (r) =>
                r.station.code.toLowerCase().includes(textKey) ||
                r.station.name.toLowerCase().includes(textKey) ||
                r.station.city.toLowerCase().includes(textKey)
            );
          if (!matchesText) return null;
        }

        // Check origin/destination along route order
        let boardStop = train.routes[0];
        let alightStop = train.routes[train.routes.length - 1];

        if (fromKey) {
          const foundFrom = train.routes.find(
            (r) =>
              r.station.code.toUpperCase() === fromKey ||
              r.station.name.toUpperCase().includes(fromKey)
          );
          if (!foundFrom) return null;
          boardStop = foundFrom;
        }

        if (toKey) {
          const foundTo = train.routes.find(
            (r) =>
              r.station.code.toUpperCase() === toKey ||
              r.station.name.toUpperCase().includes(toKey)
          );
          if (!foundTo) return null;
          alightStop = foundTo;
        }

        if (boardStop.stopSequence >= alightStop.stopSequence) {
          return null;
        }

        if (dayCode) {
          const runsOnDay = train.runningDays.some((rd) => rd.dayOfWeek === dayCode && rd.runs);
          if (!runsOnDay) return null;
        }

        const classes = train.availableClasses.split(',').map((c) => c.trim());
        if (query.travelClass && query.travelClass !== 'ALL' && !classes.includes(query.travelClass)) {
          return null;
        }

        if (query.category && query.category !== 'ALL' && train.category !== query.category) {
          return null;
        }

        const departureTime = boardStop.departureTime || boardStop.arrivalTime || '00:00';
        const arrivalTime = alightStop.arrivalTime || alightStop.departureTime || '00:00';
        const depHour = parseInt(departureTime.split(':')[0] || '0', 10);

        if (query.departureSlot && query.departureSlot !== 'ALL') {
          if (query.departureSlot === 'MORNING' && (depHour < 6 || depHour >= 12)) return null;
          if (query.departureSlot === 'AFTERNOON' && (depHour < 12 || depHour >= 18)) return null;
          if (query.departureSlot === 'EVENING' && (depHour < 18 || depHour >= 24)) return null;
          if (query.departureSlot === 'NIGHT' && depHour >= 6) return null;
        }

        const segmentDist = Math.max(50, alightStop.distanceFromSrcKm - boardStop.distanceFromSrcKm);
        const dayDiff = Math.max(0, alightStop.dayNumber - boardStop.dayNumber);
        const segDuration =
          dayDiff * 1440 + hhmmToMinutes(arrivalTime) - hhmmToMinutes(departureTime);
        const durationMinutes = segDuration > 0 ? segDuration : train.durationMinutes;

        const fareByClass: Record<string, number> = {};
        for (const cls of classes) {
          const mult = CLASS_MULTIPLIERS[cls] ?? 1.0;
          fareByClass[cls] = Math.round(segmentDist * train.baseFarePerKm * mult);
        }

        const latestLoc = train.locations[0];

        return {
          id: train.id,
          trainNumber: train.trainNumber,
          name: train.name,
          category: train.category,
          boardingStation: {
            id: boardStop.station.id,
            code: boardStop.station.code,
            name: boardStop.station.name,
            city: boardStop.station.city,
            platform: boardStop.defaultPlatform,
          },
          alightingStation: {
            id: alightStop.station.id,
            code: alightStop.station.code,
            name: alightStop.station.name,
            city: alightStop.station.city,
            platform: alightStop.defaultPlatform,
          },
          departureTime,
          arrivalTime,
          durationMinutes,
          distanceKm: segmentDist,
          runningDays: train.runningDays.filter((r) => r.runs).map((r) => r.dayOfWeek),
          availableClasses: classes,
          estimatedFares: fareByClass,
          availabilityNote: 'Sample availability (Connect IRCTC_API_KEY for live seat count)',
          delayMinutes: latestLoc?.delayMinutes ?? 0,
          delaySource: latestLoc?.sourceType ?? 'NONE',
          dataSource: train.dataSource,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (query.sortBy === 'DURATION') {
      results = results.sort((a, b) => a.durationMinutes - b.durationMinutes);
    } else if (query.sortBy === 'ARRIVAL') {
      results = results.sort((a, b) => hhmmToMinutes(a.arrivalTime) - hhmmToMinutes(b.arrivalTime));
    } else {
      results = results.sort((a, b) => hhmmToMinutes(a.departureTime) - hhmmToMinutes(b.departureTime));
    }

    return results;
  },

  async findTrainByIdOrNumber(idOrNumber: string) {
    const train = isSupabaseRestCatalogActive()
      ? await supabaseCatalog.getTrainFullByIdOrNumber(idOrNumber)
      : await prisma.train.findFirst({
          where: {
            OR: [{ id: idOrNumber }, { trainNumber: idOrNumber.toUpperCase() }],
          },
          include: {
            sourceStation: true,
            destinationStation: true,
            routes: {
              include: { station: true },
              orderBy: { stopSequence: 'asc' },
            },
            runningDays: true,
            schedules: { where: { isActive: true } },
            coachFormations: {
              include: {
                coaches: {
                  orderBy: { sequenceOrder: 'asc' },
                  include: {
                    stoppingPositions: {
                      include: { station: true },
                    },
                  },
                },
              },
              take: 1,
            },
          },
        });

    if (!train) {
      throw new NotFoundError(`Train '${idOrNumber}' not found`, 'TRAIN_NOT_FOUND');
    }

    return train;
  },

  async getLiveTracking(idOrNumber: string, journeyDate?: string) {
    const train = await this.findTrainByIdOrNumber(idOrNumber);
    const targetDate = journeyDate || new Date().toISOString().slice(0, 10);
    const live = await fetchLiveTrainStatus(train.id, train.trainNumber, train.name, targetDate);

    // Build route progress and delay prediction
    const currentIdx = live.currentStationCode
      ? train.routes.findIndex((r) => r.station.code === live.currentStationCode)
      : -1;

    const routeProgress = train.routes.map((stop, idx) => {
      let state: 'COMPLETED' | 'CURRENT' | 'UPCOMING' = 'UPCOMING';
      if (currentIdx >= 0) {
        if (idx < currentIdx) state = 'COMPLETED';
        else if (idx === currentIdx) state = 'CURRENT';
      }
      const scheduledTime = stop.arrivalTime || stop.departureTime || '00:00';
      return {
        stopSequence: stop.stopSequence,
        stationId: stop.stationId,
        stationCode: stop.station.code,
        stationName: stop.station.name,
        city: stop.station.city,
        latitude: stop.station.latitude,
        longitude: stop.station.longitude,
        scheduledArrival: stop.arrivalTime,
        scheduledDeparture: stop.departureTime,
        estimatedTime: addMinutesToHhmm(scheduledTime, live.delayMinutes),
        haltMinutes: stop.haltMinutes,
        dayNumber: stop.dayNumber,
        distanceFromSrcKm: stop.distanceFromSrcKm,
        platform: stop.defaultPlatform,
        state,
      };
    });

    // Delay Prediction Engine (strictly labeled as Track Tech Estimation)
    const remainingStops = currentIdx >= 0 ? train.routes.length - 1 - currentIdx : train.routes.length;
    const recoveryFactor = train.category === 'RAJDHANI' || train.category === 'SHATABDI' ? 0.85 : 1.05;
    const predictedDelayMinutes = Math.max(0, Math.round(live.delayMinutes * recoveryFactor));
    const finalStop = train.routes[train.routes.length - 1];
    const finalSched = finalStop?.arrivalTime || '12:00';

    const prediction = {
      targetStationCode: finalStop?.station.code ?? train.destinationStation.code,
      scheduledArrival: finalSched,
      officialOperationalUpdate:
        live.mode === 'LIVE_OFFICIAL' ? addMinutesToHhmm(finalSched, live.delayMinutes) : null,
      predictedArrival: addMinutesToHhmm(finalSched, predictedDelayMinutes),
      estimatedDelayMinutes: predictedDelayMinutes,
      confidenceScore: live.mode === 'UNAVAILABLE' ? 0.35 : remainingStops <= 2 ? 0.86 : 0.72,
      methodologyLabel: 'Track Tech Delay Prediction (Not an official railway announcement)',
      reasoning: `Calculated from current reported delay (${live.delayMinutes} min), train priority (${train.category}), and ${remainingStops} remaining stops.`,
      calculatedAt: new Date().toISOString(),
    };

    return {
      train: {
        id: train.id,
        trainNumber: train.trainNumber,
        name: train.name,
        category: train.category,
        sourceCode: train.sourceStation.code,
        destinationCode: train.destinationStation.code,
      },
      live,
      prediction,
      routeProgress,
    };
  },

  async getCoachPosition(idOrNumber: string, stationCode?: string, coachNumber?: string) {
    const train = await this.findTrainByIdOrNumber(idOrNumber);
    const formation = train.coachFormations[0];

    if (!formation) {
      return {
        trainNumber: train.trainNumber,
        trainName: train.name,
        available: false,
        message: 'Verified coach formation data is unavailable for this train.',
      };
    }

    const targetStop = stationCode
      ? train.routes.find((r) => r.station.code === stationCode.toUpperCase())
      : train.routes[0];

    if (!targetStop) {
      throw new NotFoundError(`Station '${stationCode}' is not on train ${train.trainNumber} route`);
    }

    const coaches = formation.coaches.map((c) => {
      const stopPos = c.stoppingPositions.find((sp) => sp.stationId === targetStop.stationId);
      return {
        id: c.id,
        coachNumber: c.coachNumber,
        category: c.category,
        sequenceOrder: c.sequenceOrder,
        totalSeats: c.totalSeats,
        hasWheelchairAccess: c.hasWheelchairAccess,
        isHighlighted: coachNumber ? c.coachNumber.toUpperCase() === coachNumber.toUpperCase() : false,
        stoppingPosition: stopPos
          ? {
              platformNumber: stopPos.platformNumber,
              zoneLabel: stopPos.zoneLabel,
              offsetMeters: stopPos.offsetMeters,
              nearestFacility: stopPos.nearestFacility,
              isVerified: stopPos.isVerified,
              lastUpdatedAt: stopPos.lastUpdatedAt,
            }
          : {
              platformNumber: targetStop.defaultPlatform || 'TBD',
              zoneLabel:
                c.sequenceOrder <= 3
                  ? 'Section A (Estimated)'
                  : c.sequenceOrder <= 7
                  ? 'Section B (Estimated)'
                  : 'Section C (Estimated)',
              offsetMeters: (c.sequenceOrder - 1) * 24 + 20,
              nearestFacility: 'Check platform display boards',
              isVerified: false,
              lastUpdatedAt: formation.updatedAt,
            },
      };
    });

    const highlightedCoach = coachNumber
      ? coaches.find((c) => c.coachNumber.toUpperCase() === coachNumber.toUpperCase()) ?? null
      : null;

    return {
      trainNumber: train.trainNumber,
      trainName: train.name,
      available: true,
      station: {
        id: targetStop.station.id,
        code: targetStop.station.code,
        name: targetStop.station.name,
        city: targetStop.station.city,
        latitude: targetStop.station.latitude,
        longitude: targetStop.station.longitude,
        expectedPlatform: targetStop.defaultPlatform || 'TBD',
      },
      routeStations: train.routes.map((r) => ({
        code: r.station.code,
        name: r.station.name,
        city: r.station.city,
        platform: r.defaultPlatform || '1',
        arrivalTime: r.arrivalTime,
        departureTime: r.departureTime,
      })),
      formation: {
        id: formation.id,
        rakeDirection: formation.rakeDirection,
        isVerified: formation.isVerified,
        sourceLabel: formation.sourceLabel,
        updatedAt: formation.updatedAt,
      },
      highlightedCoach,
      coaches,
    };
  },
};
