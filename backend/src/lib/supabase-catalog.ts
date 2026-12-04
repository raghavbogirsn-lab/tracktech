import { env } from '../config/env';

export interface SupabaseStationRow {
  id: string;
  code: string;
  name: string;
  city: string;
  state: string;
  zone: string | null;
  latitude: number;
  longitude: number;
  elevationMeters: number | null;
  totalPlatforms: number;
  isJunction: boolean;
  hasDetailedMap: boolean;
  dataSource: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface StationPlatformRow {
  id: string;
  stationId: string;
  platformNumber: string;
  lengthMeters: number | null;
  directionLabel: string | null;
  isAccessible: boolean;
  hasEscalator: boolean;
  hasLift: boolean;
  isActive: boolean;
  notes: string | null;
}

interface StationFacilityRow {
  id: string;
  stationId: string;
  type: string;
  name: string;
  platformNumber: string | null;
  floorLevel: string;
  coordX: number;
  coordY: number;
  isAccessible: boolean;
  openHours: string | null;
}

interface StationMapRow {
  id: string;
  stationId: string;
  mapVersion: string;
  isApproximate: boolean;
  mapType: string;
  geoJsonData: string;
  sourceLabel: string;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface TrainRow {
  id: string;
  trainNumber: string;
  name: string;
  category: string;
  sourceStationId: string;
  destinationStationId: string;
  totalDistanceKm: number;
  durationMinutes: number;
  availableClasses: string;
  baseFarePerKm: number;
  dataSource: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface TrainRouteRow {
  id: string;
  trainId: string;
  stationId: string;
  stopSequence: number;
  arrivalTime: string | null;
  departureTime: string | null;
  haltMinutes: number;
  dayNumber: number;
  distanceFromSrcKm: number;
  defaultPlatform: string | null;
}

interface TrainRunningDayRow {
  id: string;
  trainId: string;
  dayOfWeek: string;
  runs: boolean;
}

interface TrainScheduleRow {
  id: string;
  trainId: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  departureTime: string;
  arrivalTime: string;
  scheduleVersion: string;
  isActive: boolean;
}

interface TrainLocationRow {
  id: string;
  trainId: string;
  journeyDate: string;
  currentStationCode: string | null;
  lastStationCode: string | null;
  nextStationCode: string | null;
  latitude: number | null;
  longitude: number | null;
  speedKmph: number | null;
  delayMinutes: number;
  status: string;
  sourceType: string;
  isStale: boolean;
  reportedAt: string;
}

interface CoachFormationRow {
  id: string;
  trainId: string;
  effectiveDate: string;
  rakeDirection: string;
  isVerified: boolean;
  sourceLabel: string;
  notes: string | null;
  updatedAt: string;
}

interface CoachRow {
  id: string;
  formationId: string;
  coachNumber: string;
  category: string;
  sequenceOrder: number;
  totalSeats: number;
  hasWheelchairAccess: boolean;
}

interface CoachStoppingPositionRow {
  id: string;
  coachId: string;
  stationId: string;
  platformNumber: string;
  zoneLabel: string;
  offsetMeters: number;
  nearestFacility: string | null;
  isVerified: boolean;
  lastUpdatedAt: string;
}

interface FoodPartnerRow {
  id: string;
  stationId: string;
  name: string;
  cuisineType: string;
  rating: number;
  minOrderAmount: number;
  prepTimeMinutes: number;
  isDemoPartner: boolean;
  isActive: boolean;
}

interface FoodMenuRow {
  id: string;
  partnerId: string;
  itemName: string;
  description: string | null;
  category: string;
  price: number;
  isVegetarian: boolean;
  isAvailable: boolean;
}

const tableCache = new Map<string, { expiresAt: number; rows: unknown[] }>();
const CACHE_TTL_MS = 10_000;

export function isSupabaseRestCatalogActive(): boolean {
  return !env.DATABASE_URL && Boolean(env.SUPABASE_URL && env.SUPABASE_PUBLISHABLE_KEY);
}

async function fetchTable<T>(tableName: string): Promise<T[]> {
  const now = Date.now();
  const cached = tableCache.get(tableName);
  if (cached && cached.expiresAt > now) {
    return cached.rows as T[];
  }

  const baseUrl = env.SUPABASE_URL.replace(/\/+$/, '');
  const url = `${baseUrl}/rest/v1/${encodeURIComponent(tableName)}?select=*`;
  const res = await fetch(url, {
    headers: {
      apikey: env.SUPABASE_PUBLISHABLE_KEY,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Supabase REST read failed for ${tableName} (${res.status}): ${body}`);
  }

  const rows = (await res.json()) as T[];
  tableCache.set(tableName, { expiresAt: now + CACHE_TTL_MS, rows });
  return rows;
}

export const supabaseCatalog = {
  async getActiveStations() {
    const stations = await fetchTable<SupabaseStationRow>('Station');
    return stations.filter((s) => s.isActive);
  },

  async getStationWithDetails(idOrCode: string) {
    const [stations, platforms, facilities, maps, foodPartners] = await Promise.all([
      fetchTable<SupabaseStationRow>('Station'),
      fetchTable<StationPlatformRow>('StationPlatform'),
      fetchTable<StationFacilityRow>('StationFacility'),
      fetchTable<StationMapRow>('StationMap'),
      fetchTable<FoodPartnerRow>('FoodPartner'),
    ]);

    const upper = idOrCode.toUpperCase();
    const station = stations.find((s) => s.id === idOrCode || s.code.toUpperCase() === upper);
    if (!station) return null;

    const stationPlatforms = platforms
      .filter((p) => p.stationId === station.id)
      .sort((a, b) => a.platformNumber.localeCompare(b.platformNumber, undefined, { numeric: true }));

    const stationFacilities = facilities.filter((f) => f.stationId === station.id);
    const stationMaps = maps
      .filter((m) => m.stationId === station.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 1);
    const stationPartners = foodPartners.filter((fp) => fp.stationId === station.id && fp.isActive);

    return {
      ...station,
      platforms: stationPlatforms,
      facilities: stationFacilities,
      maps: stationMaps,
      foodPartners: stationPartners,
    };
  },

  async getSearchableTrains() {
    const [trains, stations, routes, runningDays, locations] = await Promise.all([
      fetchTable<TrainRow>('Train'),
      fetchTable<SupabaseStationRow>('Station'),
      fetchTable<TrainRouteRow>('TrainRoute'),
      fetchTable<TrainRunningDayRow>('TrainRunningDay'),
      fetchTable<TrainLocationRow>('TrainLocation'),
    ]);

    const stationMap = new Map(stations.map((s) => [s.id, s]));

    return trains
      .filter((t) => t.isActive)
      .map((train) => {
        const sourceStation = stationMap.get(train.sourceStationId)!;
        const destinationStation = stationMap.get(train.destinationStationId)!;
        const trainRoutes = routes
          .filter((r) => r.trainId === train.id)
          .sort((a, b) => a.stopSequence - b.stopSequence)
          .map((r) => ({ ...r, station: stationMap.get(r.stationId)! }))
          .filter((r) => Boolean(r.station));
        const trainRunningDays = runningDays.filter((rd) => rd.trainId === train.id);
        const trainLocations = locations
          .filter((l) => l.trainId === train.id)
          .sort((a, b) => new Date(b.reportedAt).getTime() - new Date(a.reportedAt).getTime())
          .slice(0, 1)
          .map((l) => ({ ...l, reportedAt: new Date(l.reportedAt) }));

        return {
          ...train,
          sourceStation,
          destinationStation,
          routes: trainRoutes,
          runningDays: trainRunningDays,
          locations: trainLocations,
        };
      });
  },

  async getTrainFullByIdOrNumber(idOrNumber: string) {
    const [trains, stations, routes, runningDays, schedules, formations, coaches, stoppingPositions] =
      await Promise.all([
        fetchTable<TrainRow>('Train'),
        fetchTable<SupabaseStationRow>('Station'),
        fetchTable<TrainRouteRow>('TrainRoute'),
        fetchTable<TrainRunningDayRow>('TrainRunningDay'),
        fetchTable<TrainScheduleRow>('TrainSchedule'),
        fetchTable<CoachFormationRow>('CoachFormation'),
        fetchTable<CoachRow>('Coach'),
        fetchTable<CoachStoppingPositionRow>('CoachStoppingPosition'),
      ]);

    const upper = idOrNumber.toUpperCase();
    const train = trains.find((t) => t.id === idOrNumber || t.trainNumber.toUpperCase() === upper);
    if (!train) return null;

    const stationMap = new Map(stations.map((s) => [s.id, s]));
    const trainRoutes = routes
      .filter((r) => r.trainId === train.id)
      .sort((a, b) => a.stopSequence - b.stopSequence)
      .map((r) => ({ ...r, station: stationMap.get(r.stationId)! }))
      .filter((r) => Boolean(r.station));

    const trainFormations = formations
      .filter((f) => f.trainId === train.id)
      .slice(0, 1)
      .map((formation) => ({
        ...formation,
        updatedAt: new Date(formation.updatedAt),
        coaches: coaches
          .filter((c) => c.formationId === formation.id)
          .sort((a, b) => a.sequenceOrder - b.sequenceOrder)
          .map((coach) => ({
            ...coach,
            stoppingPositions: stoppingPositions
              .filter((sp) => sp.coachId === coach.id)
              .map((sp) => ({
                ...sp,
                lastUpdatedAt: new Date(sp.lastUpdatedAt),
                station: stationMap.get(sp.stationId)!,
              }))
              .filter((sp) => Boolean(sp.station)),
          })),
      }));

    return {
      ...train,
      sourceStation: stationMap.get(train.sourceStationId)!,
      destinationStation: stationMap.get(train.destinationStationId)!,
      routes: trainRoutes,
      runningDays: runningDays.filter((rd) => rd.trainId === train.id),
      schedules: schedules.filter((s) => s.trainId === train.id && s.isActive),
      coachFormations: trainFormations,
    };
  },

  async getLatestTrainLocation(trainId: string, journeyDate?: string) {
    const locations = await fetchTable<TrainLocationRow>('TrainLocation');
    const matching = locations
      .filter((l) => l.trainId === trainId && (!journeyDate || l.journeyDate === journeyDate))
      .sort((a, b) => new Date(b.reportedAt).getTime() - new Date(a.reportedAt).getTime());

    const row = matching[0];
    if (!row) return null;
    return {
      ...row,
      reportedAt: new Date(row.reportedAt),
    };
  },

  async getFoodPartners(stationCode?: string, search?: string) {
    const [partners, stations, menuItems] = await Promise.all([
      fetchTable<FoodPartnerRow>('FoodPartner'),
      fetchTable<SupabaseStationRow>('Station'),
      fetchTable<FoodMenuRow>('FoodMenu'),
    ]);

    const stationMap = new Map(stations.map((s) => [s.id, s]));
    const upperCode = stationCode?.trim().toUpperCase();
    const qLower = search?.trim().toLowerCase();

    return partners
      .filter((p) => p.isActive)
      .map((partner) => {
        const station = stationMap.get(partner.stationId);
        if (!station) return null;
        if (upperCode && station.code.toUpperCase() !== upperCode) return null;

        const items = menuItems.filter(
          (m) =>
            m.partnerId === partner.id &&
            m.isAvailable &&
            (!qLower || m.itemName.toLowerCase().includes(qLower))
        );

        return {
          ...partner,
          station,
          menuItems: items,
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);
  },
};
