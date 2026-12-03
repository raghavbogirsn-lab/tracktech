import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

function buildStationMapGeoJson(stationCode: string, stationName: string, platformCount: number) {
  const nodes = [
    { id: 'ENTRANCE_MAIN', label: 'Main Gate (Gate 1)', type: 'ENTRANCE', x: 80, y: 260, floor: 'GROUND', accessible: true },
    { id: 'ENTRANCE_EAST', label: 'East Concourse Gate', type: 'ENTRANCE', x: 920, y: 260, floor: 'GROUND', accessible: true },
    { id: 'TICKET_HALL', label: 'Unreserved & PRS Ticket Hall', type: 'TICKET_COUNTER', x: 190, y: 200, floor: 'GROUND', accessible: true },
    { id: 'WAITING_HALL', label: 'AC Waiting Lounge', type: 'WAITING_ROOM', x: 320, y: 200, floor: 'GROUND', accessible: true },
    { id: 'FOOD_COURT', label: 'Jan Ahaar / Food Plaza', type: 'FOOD_OUTLET', x: 460, y: 200, floor: 'GROUND', accessible: true },
    { id: 'TOILET_MAIN', label: 'Pay & Use Restrooms', type: 'TOILET', x: 600, y: 200, floor: 'GROUND', accessible: true },
    { id: 'LIFT_WEST', label: 'Accessible Lift (West FOB)', type: 'LIFT', x: 280, y: 310, floor: 'CONCOURSE', accessible: true },
    { id: 'STAIRS_WEST', label: 'Staircase (West FOB)', type: 'FOB', x: 340, y: 310, floor: 'FOB', accessible: false },
    { id: 'ESCALATOR_CENTRAL', label: 'Central Escalator', type: 'ESCALATOR', x: 520, y: 310, floor: 'CONCOURSE', accessible: true },
    { id: 'LIFT_EAST', label: 'Accessible Lift (East FOB)', type: 'LIFT', x: 740, y: 310, floor: 'CONCOURSE', accessible: true },
    { id: 'PF_1', label: 'Platform 1 (Zone A-C)', type: 'PLATFORM', x: 280, y: 410, floor: 'GROUND', accessible: true },
    { id: 'PF_2', label: 'Platform 2 (Zone A-C)', type: 'PLATFORM', x: 420, y: 510, floor: 'GROUND', accessible: true },
    { id: 'PF_3', label: 'Platform 3 (Zone B - Coach B1/B2)', type: 'PLATFORM', x: 560, y: 510, floor: 'GROUND', accessible: true },
    { id: 'PF_4', label: `Platform ${Math.min(4, platformCount)} (Zone A-C)`, type: 'PLATFORM', x: 740, y: 610, floor: 'GROUND', accessible: true },
  ];

  const edges = [
    { from: 'ENTRANCE_MAIN', to: 'TICKET_HALL', distanceMeters: 45, accessible: true },
    { from: 'TICKET_HALL', to: 'WAITING_HALL', distanceMeters: 40, accessible: true },
    { from: 'WAITING_HALL', to: 'FOOD_COURT', distanceMeters: 45, accessible: true },
    { from: 'FOOD_COURT', to: 'TOILET_MAIN', distanceMeters: 40, accessible: true },
    { from: 'TOILET_MAIN', to: 'ENTRANCE_EAST', distanceMeters: 95, accessible: true },
    { from: 'ENTRANCE_MAIN', to: 'LIFT_WEST', distanceMeters: 70, accessible: true },
    { from: 'TICKET_HALL', to: 'STAIRS_WEST', distanceMeters: 55, accessible: false },
    { from: 'FOOD_COURT', to: 'ESCALATOR_CENTRAL', distanceMeters: 50, accessible: true },
    { from: 'ENTRANCE_EAST', to: 'LIFT_EAST', distanceMeters: 65, accessible: true },
    { from: 'LIFT_WEST', to: 'STAIRS_WEST', distanceMeters: 25, accessible: true },
    { from: 'STAIRS_WEST', to: 'ESCALATOR_CENTRAL', distanceMeters: 60, accessible: false },
    { from: 'LIFT_WEST', to: 'ESCALATOR_CENTRAL', distanceMeters: 80, accessible: true },
    { from: 'ESCALATOR_CENTRAL', to: 'LIFT_EAST', distanceMeters: 75, accessible: true },
    { from: 'LIFT_WEST', to: 'PF_1', distanceMeters: 35, accessible: true },
    { from: 'STAIRS_WEST', to: 'PF_1', distanceMeters: 30, accessible: false },
    { from: 'LIFT_WEST', to: 'PF_2', distanceMeters: 70, accessible: true },
    { from: 'ESCALATOR_CENTRAL', to: 'PF_2', distanceMeters: 55, accessible: true },
    { from: 'ESCALATOR_CENTRAL', to: 'PF_3', distanceMeters: 55, accessible: true },
    { from: 'LIFT_EAST', to: 'PF_3', distanceMeters: 65, accessible: true },
    { from: 'LIFT_EAST', to: 'PF_4', distanceMeters: 75, accessible: true },
    { from: 'PF_2', to: 'PF_3', distanceMeters: 45, accessible: true },
  ];

  return JSON.stringify({
    stationCode,
    stationName,
    scaleNote: 'Approximate schematic indoor layout for passenger orientation',
    nodes,
    edges,
  });
}

async function main() {
  console.log('Seeding Track Tech database...');

  // 1. Roles & Permissions
  const permissionsData = [
    { code: 'MANAGE_TRAINS', description: 'Create, update, and deactivate trains, routes, and schedules' },
    { code: 'MANAGE_STATIONS', description: 'Create and edit stations, coordinates, and indoor maps' },
    { code: 'MANAGE_PLATFORMS', description: 'Configure station platforms and stopping zones' },
    { code: 'MANAGE_COACHES', description: 'Manage coach formations and stopping positions' },
    { code: 'PUBLISH_NOTIFICATIONS', description: 'Publish operational announcements and delay alerts' },
    { code: 'MANAGE_USERS', description: 'View passenger accounts and manage support tickets' },
    { code: 'MANAGE_INTEGRATIONS', description: 'Monitor and configure external railway API integrations' },
    { code: 'VIEW_AUDIT_LOGS', description: 'Read security and administrative audit logs' },
  ];

  for (const perm of permissionsData) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { description: perm.description },
      create: perm,
    });
  }

  const passengerRole = await prisma.role.upsert({
    where: { name: 'PASSENGER' },
    update: {},
    create: { name: 'PASSENGER', description: 'Standard railway passenger account' },
  });

  const adminRole = await prisma.role.upsert({
    where: { name: 'ADMIN' },
    update: {},
    create: { name: 'ADMIN', description: 'Operations administrator' },
  });

  const superAdminRole = await prisma.role.upsert({
    where: { name: 'SUPER_ADMIN' },
    update: {},
    create: { name: 'SUPER_ADMIN', description: 'Full platform administrator' },
  });

  const allPermissions = await prisma.permission.findMany();
  for (const perm of allPermissions) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: adminRole.id, permissionId: perm.id } },
      update: {},
      create: { roleId: adminRole.id, permissionId: perm.id },
    });
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: superAdminRole.id, permissionId: perm.id } },
      update: {},
      create: { roleId: superAdminRole.id, permissionId: perm.id },
    });
  }

  // 2. Demo Users
  const passengerHash = await bcrypt.hash('Passenger@123', 10);
  const adminHash = await bcrypt.hash('Admin@123', 10);

  const passengerUser = await prisma.user.upsert({
    where: { email: 'passenger@tracktech.in' },
    update: {},
    create: {
      email: 'passenger@tracktech.in',
      phone: '+919876543210',
      passwordHash: passengerHash,
      fullName: 'Raghav Sharma',
      isEmailVerified: true,
      isPhoneVerified: true,
      status: 'ACTIVE',
      profile: {
        create: {
          gender: 'M',
          preferredLanguage: 'en',
          accessibilityNeeds: 'NONE',
          homeStationCode: 'NDLS',
          emergencyContact: '+919811112222',
        },
      },
      notificationPref: {
        create: {
          enableInApp: true,
          enableWebPush: true,
          enableEmail: true,
          enableSms: false,
          platformChangeAlert: true,
          delayAlert: true,
          boardingReminder: true,
          reminderIntervals: '60,40,20,15,5',
        },
      },
      locationPermissions: {
        create: {
          permissionState: 'MANUAL_ONLY',
          purposeAccepted: true,
          manualCity: 'New Delhi',
          manualLatitude: 28.6328,
          manualLongitude: 77.2197,
          retentionDays: 7,
        },
      },
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: passengerUser.id, roleId: passengerRole.id } },
    update: {},
    create: { userId: passengerUser.id, roleId: passengerRole.id },
  });

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@tracktech.in' },
    update: {},
    create: {
      email: 'admin@tracktech.in',
      phone: '+919800000001',
      passwordHash: adminHash,
      fullName: 'Priya Nair',
      isEmailVerified: true,
      isPhoneVerified: true,
      status: 'ACTIVE',
      profile: {
        create: {
          gender: 'F',
          preferredLanguage: 'en',
          accessibilityNeeds: 'NONE',
          homeStationCode: 'NDLS',
        },
      },
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: adminUser.id, roleId: adminRole.id } },
    update: {},
    create: { userId: adminUser.id, roleId: adminRole.id },
  });
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: adminUser.id, roleId: superAdminRole.id } },
    update: {},
    create: { userId: adminUser.id, roleId: superAdminRole.id },
  });

  // 3. Stations
  const stationsSeed = [
    { code: 'NDLS', name: 'New Delhi', city: 'New Delhi', state: 'Delhi', zone: 'NR', latitude: 28.6429, longitude: 77.2191, totalPlatforms: 16, isJunction: true, hasDetailedMap: true },
    { code: 'CNB', name: 'Kanpur Central', city: 'Kanpur', state: 'Uttar Pradesh', zone: 'NCR', latitude: 26.4539, longitude: 80.3512, totalPlatforms: 10, isJunction: true, hasDetailedMap: true },
    { code: 'PRYJ', name: 'Prayagraj Junction', city: 'Prayagraj', state: 'Uttar Pradesh', zone: 'NCR', latitude: 25.4448, longitude: 81.8304, totalPlatforms: 10, isJunction: true, hasDetailedMap: false },
    { code: 'DDU', name: 'Pt. Deen Dayal Upadhyaya Jn', city: 'Mughalsarai', state: 'Uttar Pradesh', zone: 'ECR', latitude: 25.2797, longitude: 83.1185, totalPlatforms: 8, isJunction: true, hasDetailedMap: false },
    { code: 'HWH', name: 'Howrah Junction', city: 'Kolkata', state: 'West Bengal', zone: 'ER', latitude: 22.5839, longitude: 88.3426, totalPlatforms: 23, isJunction: true, hasDetailedMap: true },
    { code: 'BPL', name: 'Bhopal Junction', city: 'Bhopal', state: 'Madhya Pradesh', zone: 'WCR', latitude: 23.2689, longitude: 77.4136, totalPlatforms: 6, isJunction: true, hasDetailedMap: true },
    { code: 'MMCT', name: 'Mumbai Central', city: 'Mumbai', state: 'Maharashtra', zone: 'WR', latitude: 18.9712, longitude: 72.8195, totalPlatforms: 9, isJunction: false, hasDetailedMap: true },
    { code: 'CSMT', name: 'Chhatrapati Shivaji Maharaj Terminus', city: 'Mumbai', state: 'Maharashtra', zone: 'CR', latitude: 18.9398, longitude: 72.8355, totalPlatforms: 18, isJunction: true, hasDetailedMap: true },
    { code: 'SBC', name: 'KSR Bengaluru City Jn', city: 'Bengaluru', state: 'Karnataka', zone: 'SWR', latitude: 12.9781, longitude: 77.5697, totalPlatforms: 10, isJunction: true, hasDetailedMap: true },
    { code: 'MAS', name: 'MGR Chennai Central', city: 'Chennai', state: 'Tamil Nadu', zone: 'SR', latitude: 13.0827, longitude: 80.2750, totalPlatforms: 17, isJunction: true, hasDetailedMap: true },
  ];

  const stationMap: Record<string, string> = {};

  for (const s of stationsSeed) {
    const station = await prisma.station.upsert({
      where: { code: s.code },
      update: s,
      create: s,
    });
    stationMap[s.code] = station.id;

    // Platforms 1..4
    for (let pf = 1; pf <= Math.min(4, s.totalPlatforms); pf++) {
      await prisma.stationPlatform.upsert({
        where: { stationId_platformNumber: { stationId: station.id, platformNumber: String(pf) } },
        update: {},
        create: {
          stationId: station.id,
          platformNumber: String(pf),
          lengthMeters: 620,
          directionLabel: pf % 2 === 1 ? 'Down Line / Eastbound' : 'Up Line / Northbound',
          isAccessible: true,
          hasEscalator: pf <= 3,
          hasLift: pf <= 4,
          notes: `Standard 24-coach platform at ${s.name}`,
        },
      });
    }

    // Facilities & StationMap (idempotent check)
    const existingFac = await prisma.stationFacility.count({ where: { stationId: station.id } });
    if (existingFac === 0) {
      await prisma.stationFacility.createMany({
        data: [
          { stationId: station.id, type: 'ENTRANCE', name: 'Main Gate (Gate 1)', floorLevel: 'GROUND', coordX: 80, coordY: 260, isAccessible: true },
          { stationId: station.id, type: 'TICKET_COUNTER', name: 'PRS & Unreserved Counter', floorLevel: 'GROUND', coordX: 190, coordY: 200, isAccessible: true },
          { stationId: station.id, type: 'WAITING_ROOM', name: 'AC Executive Waiting Hall', floorLevel: 'GROUND', coordX: 320, coordY: 200, isAccessible: true },
          { stationId: station.id, type: 'FOOD_OUTLET', name: 'IRCTC Food Plaza', floorLevel: 'GROUND', coordX: 460, coordY: 200, isAccessible: true },
          { stationId: station.id, type: 'TOILET', name: 'Accessible Restrooms', floorLevel: 'GROUND', coordX: 600, coordY: 200, isAccessible: true },
          { stationId: station.id, type: 'LIFT', name: 'West FOB Lift', platformNumber: '1', floorLevel: 'CONCOURSE', coordX: 280, coordY: 310, isAccessible: true },
          { stationId: station.id, type: 'ESCALATOR', name: 'Central Concourse Escalator', platformNumber: '2', floorLevel: 'CONCOURSE', coordX: 520, coordY: 310, isAccessible: true },
          { stationId: station.id, type: 'LIFT', name: 'East FOB Lift', platformNumber: '3', floorLevel: 'CONCOURSE', coordX: 740, coordY: 310, isAccessible: true },
        ],
      });
    }

    const existingMap = await prisma.stationMap.count({ where: { stationId: station.id } });
    if (existingMap === 0) {
      await prisma.stationMap.create({
        data: {
          stationId: station.id,
          mapVersion: '1.0',
          isApproximate: true,
          mapType: 'INTERACTIVE_SVG',
          geoJsonData: buildStationMapGeoJson(s.code, s.name, s.totalPlatforms),
          sourceLabel: 'Track Tech Approximate Layout (Verified Indoor GIS Pending)',
        },
      });
    }
  }

  // 4. Trains, Routes, Running Days & Coach Formations
  const trainsSeed = [
    {
      trainNumber: '12302',
      name: 'Howrah Rajdhani Express',
      category: 'RAJDHANI',
      sourceCode: 'NDLS',
      destCode: 'HWH',
      totalDistanceKm: 1451,
      durationMinutes: 1020,
      availableClasses: '1A,2A,3A',
      baseFarePerKm: 2.1,
      stops: [
        { code: 'NDLS', seq: 1, arr: null, dep: '16:50', halt: 0, day: 1, dist: 0, pf: '3' },
        { code: 'CNB', seq: 2, arr: '21:32', dep: '21:37', halt: 5, day: 1, dist: 440, pf: '2' },
        { code: 'PRYJ', seq: 3, arr: '23:43', dep: '23:45', halt: 2, day: 1, dist: 635, pf: '1' },
        { code: 'DDU', seq: 4, arr: '01:38', dep: '01:48', halt: 10, day: 2, dist: 786, pf: '4' },
        { code: 'HWH', seq: 5, arr: '09:50', dep: null, halt: 0, day: 2, dist: 1451, pf: '9' },
      ],
      coaches: [
        { num: 'ENG', cat: 'ENGINE', seats: 0 },
        { num: 'EOG1', cat: 'SLR', seats: 0 },
        { num: 'B1', cat: '3AC', seats: 72 },
        { num: 'B2', cat: '3AC', seats: 72 },
        { num: 'B3', cat: '3AC', seats: 72 },
        { num: 'B4', cat: '3AC', seats: 72 },
        { num: 'PC', cat: 'PANTRY', seats: 0 },
        { num: 'A1', cat: '2AC', seats: 52 },
        { num: 'A2', cat: '2AC', seats: 52 },
        { num: 'H1', cat: '1AC', seats: 24 },
        { num: 'EOG2', cat: 'SLR', seats: 0 },
      ],
    },
    {
      trainNumber: '12952',
      name: 'Mumbai Tejas Rajdhani Express',
      category: 'RAJDHANI',
      sourceCode: 'NDLS',
      destCode: 'MMCT',
      totalDistanceKm: 1386,
      durationMinutes: 940,
      availableClasses: '1A,2A,3A',
      baseFarePerKm: 2.2,
      stops: [
        { code: 'NDLS', seq: 1, arr: null, dep: '16:55', halt: 0, day: 1, dist: 0, pf: '2' },
        { code: 'BPL', seq: 2, arr: '23:55', dep: '00:02', halt: 7, day: 1, dist: 702, pf: '1' },
        { code: 'MMCT', seq: 3, arr: '08:35', dep: null, halt: 0, day: 2, dist: 1386, pf: '3' },
      ],
      coaches: [
        { num: 'ENG', cat: 'ENGINE', seats: 0 },
        { num: 'B1', cat: '3AC', seats: 72 },
        { num: 'B2', cat: '3AC', seats: 72 },
        { num: 'B3', cat: '3AC', seats: 72 },
        { num: 'A1', cat: '2AC', seats: 52 },
        { num: 'H1', cat: '1AC', seats: 24 },
      ],
    },
    {
      trainNumber: '12002',
      name: 'Rani Kamalapati Shatabdi Express',
      category: 'SHATABDI',
      sourceCode: 'NDLS',
      destCode: 'BPL',
      totalDistanceKm: 702,
      durationMinutes: 495,
      availableClasses: 'CC,EC',
      baseFarePerKm: 1.9,
      stops: [
        { code: 'NDLS', seq: 1, arr: null, dep: '06:00', halt: 0, day: 1, dist: 0, pf: '1' },
        { code: 'BPL', seq: 2, arr: '14:15', dep: null, halt: 0, day: 1, dist: 702, pf: '2' },
      ],
      coaches: [
        { num: 'ENG', cat: 'ENGINE', seats: 0 },
        { num: 'C1', cat: 'CHAIR_CAR', seats: 78 },
        { num: 'C2', cat: 'CHAIR_CAR', seats: 78 },
        { num: 'C3', cat: 'CHAIR_CAR', seats: 78 },
        { num: 'E1', cat: 'EXEC_CHAIR', seats: 56 },
      ],
    },
    {
      trainNumber: '12622',
      name: 'Tamil Nadu Superfast Express',
      category: 'SUPERFAST',
      sourceCode: 'NDLS',
      destCode: 'MAS',
      totalDistanceKm: 2182,
      durationMinutes: 1965,
      availableClasses: '1A,2A,3A,SL',
      baseFarePerKm: 1.15,
      stops: [
        { code: 'NDLS', seq: 1, arr: null, dep: '21:05', halt: 0, day: 1, dist: 0, pf: '4' },
        { code: 'BPL', seq: 2, arr: '06:45', dep: '06:55', halt: 10, day: 2, dist: 702, pf: '3' },
        { code: 'MAS', seq: 3, arr: '05:50', dep: null, halt: 0, day: 3, dist: 2182, pf: '5' },
      ],
      coaches: [
        { num: 'ENG', cat: 'ENGINE', seats: 0 },
        { num: 'GEN', cat: 'GENERAL', seats: 90 },
        { num: 'S1', cat: 'SLEEPER', seats: 72 },
        { num: 'S2', cat: 'SLEEPER', seats: 72 },
        { num: 'S3', cat: 'SLEEPER', seats: 72 },
        { num: 'B1', cat: '3AC', seats: 72 },
        { num: 'B2', cat: '3AC', seats: 72 },
        { num: 'A1', cat: '2AC', seats: 52 },
        { num: 'H1', cat: '1AC', seats: 24 },
      ],
    },
    {
      trainNumber: '22692',
      name: 'KSR Bengaluru Rajdhani Express',
      category: 'RAJDHANI',
      sourceCode: 'NDLS',
      destCode: 'SBC',
      totalDistanceKm: 2367,
      durationMinutes: 2010,
      availableClasses: '1A,2A,3A',
      baseFarePerKm: 2.0,
      stops: [
        { code: 'NDLS', seq: 1, arr: null, dep: '19:50', halt: 0, day: 1, dist: 0, pf: '3' },
        { code: 'BPL', seq: 2, arr: '04:05', dep: '04:15', halt: 10, day: 2, dist: 702, pf: '2' },
        { code: 'SBC', seq: 3, arr: '05:20', dep: null, halt: 0, day: 3, dist: 2367, pf: '1' },
      ],
      coaches: [
        { num: 'ENG', cat: 'ENGINE', seats: 0 },
        { num: 'B1', cat: '3AC', seats: 72 },
        { num: 'B2', cat: '3AC', seats: 72 },
        { num: 'B3', cat: '3AC', seats: 72 },
        { num: 'A1', cat: '2AC', seats: 52 },
        { num: 'H1', cat: '1AC', seats: 24 },
      ],
    },
    {
      trainNumber: '12860',
      name: 'Gitanjali Superfast Express',
      category: 'SUPERFAST',
      sourceCode: 'CSMT',
      destCode: 'HWH',
      totalDistanceKm: 1968,
      durationMinutes: 1830,
      availableClasses: '2A,3A,SL',
      baseFarePerKm: 1.1,
      stops: [
        { code: 'CSMT', seq: 1, arr: null, dep: '06:00', halt: 0, day: 1, dist: 0, pf: '14' },
        { code: 'HWH', seq: 2, arr: '12:30', dep: null, halt: 0, day: 2, dist: 1968, pf: '12' },
      ],
      coaches: [
        { num: 'ENG', cat: 'ENGINE', seats: 0 },
        { num: 'GEN', cat: 'GENERAL', seats: 90 },
        { num: 'S1', cat: 'SLEEPER', seats: 72 },
        { num: 'S2', cat: 'SLEEPER', seats: 72 },
        { num: 'B1', cat: '3AC', seats: 72 },
        { num: 'B2', cat: '3AC', seats: 72 },
        { num: 'A1', cat: '2AC', seats: 52 },
      ],
    },
  ];

  const today = new Date().toISOString().slice(0, 10);
  const tomorrowDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  for (const t of trainsSeed) {
    const train = await prisma.train.upsert({
      where: { trainNumber: t.trainNumber },
      update: {
        name: t.name,
        category: t.category,
        totalDistanceKm: t.totalDistanceKm,
        durationMinutes: t.durationMinutes,
        availableClasses: t.availableClasses,
        baseFarePerKm: t.baseFarePerKm,
      },
      create: {
        trainNumber: t.trainNumber,
        name: t.name,
        category: t.category,
        sourceStationId: stationMap[t.sourceCode],
        destinationStationId: stationMap[t.destCode],
        totalDistanceKm: t.totalDistanceKm,
        durationMinutes: t.durationMinutes,
        availableClasses: t.availableClasses,
        baseFarePerKm: t.baseFarePerKm,
      },
    });

    // Running days (daily)
    for (const day of ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']) {
      await prisma.trainRunningDay.upsert({
        where: { trainId_dayOfWeek: { trainId: train.id, dayOfWeek: day } },
        update: { runs: true },
        create: { trainId: train.id, dayOfWeek: day, runs: true },
      });
    }

    // Routes
    for (const st of t.stops) {
      await prisma.trainRoute.upsert({
        where: { trainId_stopSequence: { trainId: train.id, stopSequence: st.seq } },
        update: {
          arrivalTime: st.arr,
          departureTime: st.dep,
          haltMinutes: st.halt,
          dayNumber: st.day,
          distanceFromSrcKm: st.dist,
          defaultPlatform: st.pf,
        },
        create: {
          trainId: train.id,
          stationId: stationMap[st.code],
          stopSequence: st.seq,
          arrivalTime: st.arr,
          departureTime: st.dep,
          haltMinutes: st.halt,
          dayNumber: st.day,
          distanceFromSrcKm: st.dist,
          defaultPlatform: st.pf,
        },
      });
    }

    // Schedule
    const existingSched = await prisma.trainSchedule.count({ where: { trainId: train.id } });
    if (existingSched === 0) {
      await prisma.trainSchedule.create({
        data: {
          trainId: train.id,
          effectiveFrom: new Date('2026-01-01'),
          departureTime: t.stops[0].dep ?? '06:00',
          arrivalTime: t.stops[t.stops.length - 1].arr ?? '18:00',
          scheduleVersion: '2026-TT-01',
        },
      });
    }

    // Coach Formation & Stopping Positions
    const existingFormation = await prisma.coachFormation.findFirst({ where: { trainId: train.id } });
    if (!existingFormation) {
      const formation = await prisma.coachFormation.create({
        data: {
          trainId: train.id,
          effectiveDate: today,
          rakeDirection: 'FORWARD',
          isVerified: false,
          sourceLabel: 'Sample Rake Composition (Admin/CRIS Update Ready)',
        },
      });

      const boardingStop = t.stops[0];
      const boardingStationId = stationMap[boardingStop.code];

      for (let idx = 0; idx < t.coaches.length; idx++) {
        const c = t.coaches[idx];
        const coach = await prisma.coach.create({
          data: {
            formationId: formation.id,
            coachNumber: c.num,
            category: c.cat,
            sequenceOrder: idx + 1,
            totalSeats: c.seats,
            hasWheelchairAccess: c.cat === '3AC' || c.cat === 'SLR' || c.cat === 'CHAIR_CAR',
          },
        });

        const section = idx < 3 ? 'Section A (Front)' : idx < 7 ? 'Section B (Mid)' : 'Section C (Rear)';
        await prisma.coachStoppingPosition.create({
          data: {
            coachId: coach.id,
            stationId: boardingStationId,
            platformNumber: boardingStop.pf,
            zoneLabel: section,
            offsetMeters: idx * 24 + 20,
            nearestFacility: idx < 3 ? 'West FOB Lift' : idx < 7 ? 'Central Escalator' : 'East FOB Lift',
            isVerified: false,
          },
        });
      }
    }

    // Sample Live Location (explicitly marked DEMO_SIMULATED)
    const existingLoc = await prisma.trainLocation.findFirst({ where: { trainId: train.id, journeyDate: today } });
    if (!existingLoc) {
      const midStop = t.stops.length > 2 ? t.stops[1] : t.stops[0];
      const nextStop = t.stops[Math.min(2, t.stops.length - 1)];
      const midStation = stationsSeed.find((s) => s.code === midStop.code)!;
      await prisma.trainLocation.create({
        data: {
          trainId: train.id,
          journeyDate: today,
          currentStationCode: midStop.code,
          lastStationCode: t.stops[0].code,
          nextStationCode: nextStop.code,
          latitude: midStation.latitude,
          longitude: midStation.longitude,
          speedKmph: 108,
          delayMinutes: t.trainNumber === '12302' ? 14 : t.trainNumber === '12622' ? 28 : 0,
          status: t.trainNumber === '12622' ? 'DELAYED' : 'RUNNING',
          sourceType: 'DEMO_SIMULATED',
          isStale: false,
        },
      });
    }
  }

  // 5. Food Partners & Menus
  const foodPartnersSeed = [
    {
      stationCode: 'NDLS',
      name: 'Comesum Rail Plaza (Demo)',
      cuisineType: 'North Indian, Thali, Snacks',
      rating: 4.3,
      items: [
        { itemName: 'Deluxe Veg Rail Thali', description: 'Paneer butter masala, dal tadka, 3 rotis, jeera rice, gulab jamun', category: 'THALI', price: 240, isVegetarian: true },
        { itemName: 'Aloo Paratha & Curd Combo', description: '2 stuffed parathas with spiced curd and pickle', category: 'COMBO', price: 145, isVegetarian: true },
        { itemName: 'Masala Chai & Samosa (2 pcs)', description: 'Hot ginger masala tea with crisp potato samosas', category: 'SNACKS', price: 75, isVegetarian: true },
      ],
    },
    {
      stationCode: 'CNB',
      name: 'Kanpur Zaika Kitchen (Demo)',
      cuisineType: 'Biryani, North Indian, Combos',
      rating: 4.1,
      items: [
        { itemName: 'Awadhi Veg Dum Biryani', description: 'Fragrant basmati rice with vegetables, raita, and salan', category: 'BIRYANI', price: 220, isVegetarian: true },
        { itemName: 'Chole Bhature Express Box', description: 'Spiced Punjabi chole with 2 fluffy bhaturas', category: 'COMBO', price: 160, isVegetarian: true },
      ],
    },
    {
      stationCode: 'BPL',
      name: 'Bhopal Junction Tiffin Co. (Demo)',
      cuisineType: 'South Indian, Snacks, Thali',
      rating: 4.4,
      items: [
        { itemName: 'Ghee Masala Dosa & Filter Coffee', description: 'Crisp dosa with sambar, coconut chutney, and South Indian coffee', category: 'SOUTH_INDIAN', price: 155, isVegetarian: true },
        { itemName: 'Executive Jain Meal Box', description: 'Zero onion-garlic dal, sabzi, 4 phulkas, rice & sweet', category: 'THALI', price: 230, isVegetarian: true },
      ],
    },
  ];

  for (const fp of foodPartnersSeed) {
    const existingFp = await prisma.foodPartner.findFirst({ where: { name: fp.name } });
    if (!existingFp) {
      await prisma.foodPartner.create({
        data: {
          stationId: stationMap[fp.stationCode],
          name: fp.name,
          cuisineType: fp.cuisineType,
          rating: fp.rating,
          isDemoPartner: true,
          menuItems: {
            create: fp.items,
          },
        },
      });
    }
  }

  // 6. Sample Passenger Booking, Upcoming Journey, Saved Station & Saved Passenger
  const rajdhani = await prisma.train.findUnique({ where: { trainNumber: '12302' } });
  if (rajdhani) {
    const existingBooking = await prisma.booking.findUnique({ where: { bookingReference: 'RS-DEMO-12302' } });
    if (!existingBooking) {
      const booking = await prisma.booking.create({
        data: {
          bookingReference: 'RS-DEMO-12302',
          pnrNumber: '2451893201',
          userId: passengerUser.id,
          trainId: rajdhani.id,
          sourceStationId: stationMap['NDLS'],
          destinationStationId: stationMap['HWH'],
          journeyDate: tomorrowDate,
          travelClass: '3A',
          quota: 'GN',
          totalFare: 3047,
          status: 'CONFIRMED',
          paymentStatus: 'PAID',
          providerName: 'IRCTC_AUTHORIZED_ADAPTER',
          providerMode: 'INTEGRATION_READY_DEMO',
          providerRef: 'DEMO-TXN-9901',
          passengers: {
            create: [
              {
                name: 'Raghav Sharma',
                age: 29,
                gender: 'M',
                berthPreference: 'SL',
                assignedCoach: 'B2',
                assignedSeat: '31',
                currentStatus: 'CNF',
              },
            ],
          },
        },
      });

      const journey = await prisma.journeyRecord.create({
        data: {
          userId: passengerUser.id,
          bookingId: booking.id,
          trainId: rajdhani.id,
          boardingStationId: stationMap['NDLS'],
          journeyDate: tomorrowDate,
          scheduledDeparture: '16:50',
          coachNumber: 'B2',
          seatNumber: '31',
          platformNumber: '3',
          status: 'UPCOMING',
        },
      });

      const depTime = new Date(`${tomorrowDate}T16:50:00+05:30`);
      for (const offset of [60, 40, 20, 15, 5]) {
        await prisma.reminderSchedule.create({
          data: {
            userId: passengerUser.id,
            journeyId: journey.id,
            offsetMinutes: offset,
            scheduledTriggerAt: new Date(depTime.getTime() - offset * 60000),
            status: 'PENDING',
          },
        });
      }

      await prisma.notification.create({
        data: {
          userId: passengerUser.id,
          journeyId: journey.id,
          type: 'REMINDER',
          title: 'Upcoming Journey Ready: 12302 Howrah Rajdhani Express',
          message: `Coach B2 (Seat 31) is scheduled from New Delhi (NDLS) Platform 3 at 16:50 on ${tomorrowDate}. Smart boarding reminders are active.`,
          channel: 'IN_APP',
          deliveryStatus: 'SENT',
          sentAt: new Date(),
        },
      });
    }
  }

  await prisma.savedStation.upsert({
    where: { userId_stationId: { userId: passengerUser.id, stationId: stationMap['NDLS'] } },
    update: {},
    create: { userId: passengerUser.id, stationId: stationMap['NDLS'], label: 'Home Boarding' },
  });

  const existingSavedPax = await prisma.savedPassenger.count({ where: { userId: passengerUser.id } });
  if (existingSavedPax === 0) {
    await prisma.savedPassenger.create({
      data: {
        userId: passengerUser.id,
        fullName: 'Asha Sharma',
        age: 62,
        gender: 'F',
        berthPreference: 'LB',
      },
    });
  }

  // 7. API Integration Registry
  const integrationsSeed = [
    {
      code: 'NTES_LIVE',
      name: 'NTES / CRIS Live Train Running Status',
      category: 'RAILWAY_DATA',
      status: process.env.NTES_LIVE_API_KEY ? 'CONNECTED' : 'PENDING_CREDENTIALS',
      mode: process.env.NTES_LIVE_API_KEY ? 'LIVE' : 'DEMO_FALLBACK',
      requiredEnvVars: 'NTES_LIVE_API_KEY, NTES_BASE_URL',
    },
    {
      code: 'PNR_ENQUIRY',
      name: 'Authorized Indian Railways PNR Enquiry',
      category: 'RAILWAY_DATA',
      status: process.env.PNR_API_KEY ? 'CONNECTED' : 'PENDING_CREDENTIALS',
      mode: process.env.PNR_API_KEY ? 'LIVE' : 'DEMO_FALLBACK',
      requiredEnvVars: 'PNR_API_KEY',
    },
    {
      code: 'IRCTC_BOOKING',
      name: 'IRCTC / Authorized B2B Ticket Booking Gateway',
      category: 'BOOKING',
      status: process.env.IRCTC_API_KEY ? 'CONNECTED' : 'PENDING_CREDENTIALS',
      mode: process.env.IRCTC_API_KEY ? 'LIVE' : 'DEMO_FALLBACK',
      requiredEnvVars: 'IRCTC_API_KEY, IRCTC_PARTNER_ID, PAYMENT_GATEWAY_KEY',
    },
    {
      code: 'MAPS_ROUTING',
      name: 'Station & Last-Mile Maps Routing (OSM / Google / Mapbox)',
      category: 'MAPPING',
      status: 'CONNECTED',
      mode: process.env.GOOGLE_MAPS_API_KEY ? 'LIVE' : 'DEMO_FALLBACK',
      requiredEnvVars: 'MAPS_PROVIDER, GOOGLE_MAPS_API_KEY or MAPBOX_ACCESS_TOKEN',
    },
    {
      code: 'PUSH_NOTIFICATIONS',
      name: 'Firebase Cloud Messaging & SMTP/SMS Alerts',
      category: 'NOTIFICATION',
      status: process.env.FCM_PROJECT_ID ? 'CONNECTED' : 'PENDING_CREDENTIALS',
      mode: process.env.FCM_PROJECT_ID ? 'LIVE' : 'DEMO_FALLBACK',
      requiredEnvVars: 'FCM_PROJECT_ID, SMTP_HOST, SMS_PROVIDER_API_KEY',
    },
    {
      code: 'ECATERING',
      name: 'IRCTC eCatering / Onboard Food Partner API',
      category: 'FOOD',
      status: process.env.ECATERING_API_KEY ? 'CONNECTED' : 'PENDING_CREDENTIALS',
      mode: process.env.ECATERING_API_KEY ? 'LIVE' : 'DEMO_FALLBACK',
      requiredEnvVars: 'ECATERING_API_KEY',
    },
  ];

  for (const integ of integrationsSeed) {
    await prisma.aPIIntegration.upsert({
      where: { code: integ.code },
      update: integ,
      create: integ,
    });
  }

  console.log('Track Tech seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
