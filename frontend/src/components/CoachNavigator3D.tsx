'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Accessibility,
  Compass,
  LocateFixed,
  Navigation,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  MapPin,
  Search,
  Train,
  AlertTriangle,
} from 'lucide-react';
import type { CoachItem } from '@/components/CoachFormationView';
import type { IndoorEdge, IndoorNode, IndoorRoute } from '@/components/StationIndoorMap';

export type CoachNavMode = 'outside' | 'indoor' | 'coach';

export interface LocationPreset {
  label: string;
  lat: number;
  lon: number;
  note: string;
}

const FACILITY_SYNONYMS: Record<string, string[]> = {
  LIFT: ['elevator', 'elivator', 'lift', 'wheelchair', 'fob lift', 'accessible'],
  TOILET: ['washroom', 'toilet', 'restroom', 'bathroom', 'wc', 'loo', 'sanitation'],
  FOOD_OUTLET: ['food', 'catering', 'snack', 'meal', 'water', 'drinking water', 'plaza', 'restaurant', 'tea', 'coffee'],
  WAITING_ROOM: ['waiting', 'lounge', 'ac hall', 'rest', 'seating', 'water'],
  TICKET_COUNTER: ['ticket', 'prs', 'booking', 'counter', 'unreserved', 'enquiry', 'help'],
  ESCALATOR: ['escalator', 'moving stairs', 'fob'],
  FOB: ['stairs', 'staircase', 'foot over bridge', 'bridge', 'fob'],
  ENTRANCE: ['gate', 'entrance', 'exit', 'main gate', 'concourse'],
  PLATFORM: ['platform', 'pf', 'track', 'boarding'],
};

const FACILITY_CATEGORIES = [
  { id: 'ALL', label: 'All Facilities' },
  { id: 'ELEVATOR', label: 'Elevators / Lifts' },
  { id: 'WASHROOM', label: 'Washrooms' },
  { id: 'WAITING_FOOD', label: 'Waiting & Food' },
  { id: 'PLATFORMS_GATES', label: 'Gates & Platforms' },
] as const;

interface Props {
  navMode: CoachNavMode;
  stationCode: string;
  stationName: string;
  stationLat: number;
  stationLon: number;
  userLat: number;
  userLon: number;
  isInsideStation: boolean;
  distanceMeters: number;
  expectedPlatform: string;
  targetCoach: CoachItem | null;
  coaches: CoachItem[];
  nodes: IndoorNode[];
  edges: IndoorEdge[];
  route: IndoorRoute | null;
  isApproximate: boolean;
  accessibleOnly: boolean;
  indoorFromNode: string;
  indoorTargetNode: string;
  onChangeIndoorFromNode: (nodeId: string) => void;
  onChangeIndoorTargetNode: (nodeId: string) => void;
  onToggleAccessible: (val: boolean) => void;
  onSimulateLocation: (mode: 'OUTSIDE' | 'INSIDE') => void;
  onSetCoordinates: (lat: number, lon: number, statusText: string) => void;
  onRequestGps: () => void;
  gpsStatus: string;
}

interface Point3D {
  x: number;
  y: number;
  z: number;
}

function getBearingInfo(fromLat: number, fromLon: number, toLat: number, toLon: number) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const dLon = toRad(toLon - fromLon);
  const lat1 = toRad(fromLat);
  const lat2 = toRad(toLat);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  const deg = (toDeg(Math.atan2(y, x)) + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const cardinal = dirs[Math.round(deg / 45) % 8];
  return { degrees: Math.round(deg), cardinal };
}

function project3D(
  p: Point3D,
  yawDeg: number,
  pitchDeg: number,
  zoom: number,
  cx: number,
  cy: number
) {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;

  const x1 = p.x * Math.cos(yaw) - p.y * Math.sin(yaw);
  const y1 = p.x * Math.sin(yaw) + p.y * Math.cos(yaw);
  const z1 = p.z;

  const y2 = y1 * Math.cos(pitch) - z1 * Math.sin(pitch);
  const z2 = y1 * Math.sin(pitch) + z1 * Math.cos(pitch);

  const perspective = 1100 / Math.max(300, 1100 + y2 * 0.45);
  return {
    sx: cx + x1 * zoom * perspective,
    sy: cy - z2 * zoom * perspective + y2 * 0.48 * zoom * perspective,
    depth: y2,
  };
}

function draw3DBox(
  ctx: CanvasRenderingContext2D,
  center: Point3D,
  w: number,
  d: number,
  h: number,
  colors: { top: string; left: string; right: string; stroke?: string },
  cam: { yaw: number; pitch: number; zoom: number; cx: number; cy: number }
) {
  const hw = w / 2;
  const hd = d / 2;
  const b0 = project3D({ x: center.x - hw, y: center.y - hd, z: center.z }, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
  const b1 = project3D({ x: center.x + hw, y: center.y - hd, z: center.z }, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
  const b2 = project3D({ x: center.x + hw, y: center.y + hd, z: center.z }, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
  const b3 = project3D({ x: center.x - hw, y: center.y + hd, z: center.z }, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);

  const t0 = project3D({ x: center.x - hw, y: center.y - hd, z: center.z + h }, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
  const t1 = project3D({ x: center.x + hw, y: center.y - hd, z: center.z + h }, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
  const t2 = project3D({ x: center.x + hw, y: center.y + hd, z: center.z + h }, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
  const t3 = project3D({ x: center.x - hw, y: center.y + hd, z: center.z + h }, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);

  const fillPoly = (pts: Array<{ sx: number; sy: number }>, fill: string) => {
    ctx.beginPath();
    ctx.moveTo(pts[0].sx, pts[0].sy);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (colors.stroke) {
      ctx.strokeStyle = colors.stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  };

  fillPoly([b0, b1, t1, t0], colors.left);
  fillPoly([b1, b2, t2, t1], colors.right);
  fillPoly([b2, b3, t3, t2], colors.left);
  fillPoly([b3, b0, t0, t3], colors.right);
  fillPoly([t0, t1, t2, t3], colors.top);
}

const CITY_PRESETS: LocationPreset[] = [
  { label: 'Connaught Place, Delhi', lat: 28.6315, lon: 77.2167, note: '~1.3 km from NDLS' },
  { label: 'India Gate, Delhi', lat: 28.6129, lon: 77.2295, note: '~3.5 km South-East of NDLS' },
  { label: 'Karol Bagh, Delhi', lat: 28.6519, lon: 77.1909, note: '~2.9 km West of NDLS' },
  { label: 'Kanpur Mall Road', lat: 26.4652, lon: 80.3498, note: '~1.3 km North of CNB' },
  { label: 'Prayagraj Civil Lines', lat: 25.4525, lon: 81.8342, note: '~0.9 km North-East of PRYJ' },
  { label: 'Howrah Maidan', lat: 22.5831, lon: 88.3292, note: '~1.4 km West of HWH' },
];

export function CoachNavigator3D({
  navMode,
  stationCode,
  stationName,
  stationLat,
  stationLon,
  userLat,
  userLon,
  isInsideStation,
  distanceMeters,
  expectedPlatform,
  targetCoach,
  coaches,
  nodes,
  route,
  isApproximate,
  accessibleOnly,
  indoorFromNode,
  indoorTargetNode,
  onChangeIndoorFromNode,
  onChangeIndoorTargetNode,
  onToggleAccessible,
  onSimulateLocation,
  onSetCoordinates,
  onRequestGps,
  gpsStatus,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [yaw, setYaw] = useState(-28);
  const [pitch, setPitch] = useState(52);
  const [zoom, setZoom] = useState(1.0);
  const [dragging, setDragging] = useState(false);
  const [lastMouse, setLastMouse] = useState({ x: 0, y: 0 });
  const [animProgress, setAnimProgress] = useState(0);
  const [walkingDemo, setWalkingDemo] = useState(false);

  const [customLat, setCustomLat] = useState(String(userLat));
  const [customLon, setCustomLon] = useState(String(userLon));
  const [facilityQuery, setFacilityQuery] = useState('');
  const [facilityCategory, setFacilityCategory] = useState<(typeof FACILITY_CATEGORIES)[number]['id']>('ALL');

  const filteredFacilities = useMemo(() => {
    const q = facilityQuery.trim().toLowerCase();
    return nodes.filter((n) => {
      if (facilityCategory === 'ELEVATOR' && n.type !== 'LIFT' && n.type !== 'ESCALATOR') return false;
      if (facilityCategory === 'WASHROOM' && n.type !== 'TOILET') return false;
      if (
        facilityCategory === 'WAITING_FOOD' &&
        n.type !== 'WAITING_ROOM' &&
        n.type !== 'FOOD_OUTLET' &&
        n.type !== 'TICKET_COUNTER'
      ) {
        return false;
      }
      if (facilityCategory === 'PLATFORMS_GATES' && n.type !== 'PLATFORM' && n.type !== 'ENTRANCE') return false;

      if (!q) return true;
      const syns = FACILITY_SYNONYMS[n.type] || [];
      return (
        n.label.toLowerCase().includes(q) ||
        n.type.toLowerCase().includes(q) ||
        n.floor.toLowerCase().includes(q) ||
        syns.some((s) => s.includes(q) || q.includes(s))
      );
    });
  }, [nodes, facilityQuery, facilityCategory]);

  const activeTargetNode = useMemo(
    () => nodes.find((n) => n.id === indoorTargetNode) || null,
    [nodes, indoorTargetNode]
  );

  useEffect(() => {
    setCustomLat(userLat.toFixed(5));
    setCustomLon(userLon.toFixed(5));
  }, [userLat, userLon]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setAnimProgress((prev) => {
        const speed = walkingDemo ? 0.2 : 0.08;
        const next = prev + dt * speed;
        if (walkingDemo && next >= 0.98 && !isInsideStation) {
          setWalkingDemo(false);
          onSimulateLocation('INSIDE');
          return 0;
        }
        return next > 1 ? 0 : next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [walkingDemo, isInsideStation, onSimulateLocation]);

  const bearing = useMemo(
    () => getBearingInfo(userLat, userLon, stationLat, stationLon),
    [userLat, userLon, stationLat, stationLon]
  );

  const outdoorEtaMin = Math.max(1, Math.round((distanceMeters / 1000 / 22) * 60));

  const outdoorSteps = useMemo(() => {
    const distText =
      distanceMeters >= 1000 ? `${(distanceMeters / 1000).toFixed(2)} km` : `${distanceMeters} m`;
    return [
      `Start at your location (${userLat.toFixed(4)}, ${userLon.toFixed(4)})`,
      `Head ${bearing.cardinal} (${bearing.degrees}°) toward ${stationName} (${stationCode}) — ${distText}`,
      `Enter ${stationName} Main Gate 1 to switch automatically to 3D Indoor Station Map for Coach ${targetCoach?.coachNumber || 'Zone'}`,
    ];
  }, [bearing, distanceMeters, stationCode, stationName, targetCoach?.coachNumber, userLat, userLon]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#0F2942');
    bg.addColorStop(0.28, '#173C5E');
    bg.addColorStop(1, '#E2E8F0');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const cam = { yaw, pitch, zoom, cx: width / 2, cy: height * 0.56 };

    if (navMode === 'outside') {
      // ================================================
      // 3D OUTDOOR APPROACH MAP (Dynamic Direction & Distance)
      // ================================================
      // Ground grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      for (let g = -300; g <= 300; g += 50) {
        const a = project3D({ x: g, y: -260, z: 0 }, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
        const b = project3D({ x: g, y: 260, z: 0 }, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();

        const c = project3D({ x: -300, y: g, z: 0 }, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
        const d = project3D({ x: 300, y: g, z: 0 }, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
        ctx.beginPath();
        ctx.moveTo(c.sx, c.sy);
        ctx.lineTo(d.sx, d.sy);
        ctx.stroke();
      }

      // 3D Compass Cardinal Labels on ground plane
      const compassPts = [
        { label: 'N', x: 0, y: -235 },
        { label: 'S', x: 0, y: 235 },
        { label: 'E', x: 265, y: 0 },
        { label: 'W', x: -265, y: 0 },
      ];
      compassPts.forEach((cp) => {
        const p = project3D({ x: cp.x, y: cp.y, z: 4 }, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
        ctx.fillStyle = 'rgba(15, 41, 66, 0.75)';
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(cp.label, p.sx, p.sy + 3.5);
      });

      // Station complex centered near origin (x: 40, y: 0) with station-seeded styling
      const seed = stationCode.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const trackOffset = (seed % 3) * 14;

      // Surrounding buildings positioned based on station seed so switching station visibly changes scene
      const blocks = [
        { x: -160 + (seed % 40), y: -130, w: 56, d: 52, h: 36 + (seed % 18) },
        { x: -145, y: 125 - (seed % 30), w: 62, d: 48, h: 32 },
        { x: 140, y: -135, w: 54, d: 54, h: 42 },
        { x: 155, y: 120, w: 64, d: 46, h: 34 },
      ];
      for (const blk of blocks) {
        draw3DBox(
          ctx,
          { x: blk.x, y: blk.y, z: 0 },
          blk.w,
          blk.d,
          blk.h,
          { top: '#CBD5E1', left: '#94A3B8', right: '#64748B', stroke: '#475569' },
          cam
        );
      }

      // Station Building & Tracks at (0, 0)
      draw3DBox(
        ctx,
        { x: 25, y: trackOffset - 10, z: 0 },
        95,
        150,
        46,
        { top: '#1E3A5F', left: '#0F2942', right: '#0A1D30', stroke: '#38BDF8' },
        cam
      );

      // Station Gate 1 Beacon at (-30, 0)
      const gatePos: Point3D = { x: -24, y: 0, z: 0 };
      draw3DBox(
        ctx,
        gatePos,
        24,
        44,
        34,
        { top: '#EA580C', left: '#C2410C', right: '#9A3412', stroke: '#FFF7ED' },
        cam
      );

      // Real-direction vector from Station -> User
      const dLat = userLat - stationLat;
      const dLon = userLon - stationLon;
      const angle = Math.atan2(-dLat, dLon); // Screen Y is South (+y), North (-y), East (+x)
      // Scale distance: 250m -> 95 units, 5km+ -> 230 units
      const scaledRadius = Math.min(230, Math.max(95, 85 + (Math.min(distanceMeters, 5000) / 5000) * 145));
      const userX = Math.cos(angle) * scaledRadius;
      const userY = Math.sin(angle) * scaledRadius;

      // Dynamic elbow road from passenger's real compass direction to Gate 1
      const midX = (userX + gatePos.x) * 0.5;
      const midY = userY * 0.35;
      const pathPts: Point3D[] = [
        { x: userX, y: userY, z: 2 },
        { x: midX, y: userY * 0.72, z: 2 },
        { x: midX * 0.45, y: midY, z: 2 },
        { x: gatePos.x, y: gatePos.y, z: 2 },
      ];

      const projPath = pathPts.map((p) => project3D(p, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy));
      ctx.beginPath();
      ctx.moveTo(projPath[0].sx, projPath[0].sy);
      for (let i = 1; i < projPath.length; i++) ctx.lineTo(projPath[i].sx, projPath[i].sy);
      ctx.strokeStyle = '#1D4ED8';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.strokeStyle = '#60A5FA';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Passenger position marker
      const t = walkingDemo ? animProgress : 0.03;
      const segIdx = Math.min(pathPts.length - 2, Math.floor(t * (pathPts.length - 1)));
      const localT = t * (pathPts.length - 1) - segIdx;
      const uPos: Point3D = {
        x: pathPts[segIdx].x + (pathPts[segIdx + 1].x - pathPts[segIdx].x) * localT,
        y: pathPts[segIdx].y + (pathPts[segIdx + 1].y - pathPts[segIdx].y) * localT,
        z: 10,
      };
      const uProj = project3D(uPos, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
      ctx.beginPath();
      ctx.arc(uProj.sx, uProj.sy, 15, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(37, 99, 235, 0.28)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(uProj.sx, uProj.sy, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = '#2563EB';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Station Gate Label
      const gateProj = project3D({ x: gatePos.x, y: gatePos.y, z: 54 }, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
      ctx.fillStyle = '#0F2942';
      ctx.fillRect(gateProj.sx - 74, gateProj.sy - 20, 148, 22);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${stationCode} MAIN GATE 1`, gateProj.sx, gateProj.sy - 5);

      // User Location Badge
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(uProj.sx - 56, uProj.sy - 33, 112, 18);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(`YOU (${bearing.cardinal} · ${(distanceMeters / 1000).toFixed(1)} km)`, uProj.sx, uProj.sy - 20);
    } else {
      // ================================================
      // 3D INDOOR RAILWAY STATION MAP -> EXACT COACH STOP
      // ================================================
      draw3DBox(
        ctx,
        { x: 0, y: 0, z: -6 },
        560,
        380,
        6,
        { top: '#F1F5F9', left: '#CBD5E1', right: '#94A3B8', stroke: '#CBD5E1' },
        cam
      );

      const mapCoord = (nx: number, ny: number, z = 0): Point3D => ({
        x: ((nx - 500) / 500) * 250,
        y: ((ny - 340) / 340) * 165,
        z,
      });

      const pfYs = [410, 510, 610];
      pfYs.forEach((py, idx) => {
        const c3 = mapCoord(510, py, 0);
        const pfNum = String(idx + 1);
        const isTargetPf = pfNum === expectedPlatform || (idx === 2 && Number(expectedPlatform) >= 3);
        draw3DBox(
          ctx,
          c3,
          440,
          36,
          10,
          {
            top: isTargetPf ? '#D1FAE5' : '#E2E8F0',
            left: isTargetPf ? '#1B7A43' : '#94A3B8',
            right: isTargetPf ? '#145D33' : '#64748B',
            stroke: isTargetPf ? '#1B7A43' : '#94A3B8',
          },
          cam
        );
      });

      const concourseBlocks = [
        { id: 'ENTRANCE_MAIN', x: 80, y: 260, w: 34, d: 34, h: 32, top: '#1B7A43', label: 'GATE 1' },
        { id: 'TICKET_HALL', x: 190, y: 200, w: 46, d: 36, h: 28, top: '#0F2942', label: 'TICKETS' },
        { id: 'WAITING_HALL', x: 320, y: 200, w: 50, d: 36, h: 28, top: '#173C5E', label: 'WAITING' },
        { id: 'FOOD_COURT', x: 460, y: 200, w: 50, d: 36, h: 28, top: '#F59E0B', label: 'FOOD' },
        { id: 'TOILET_MAIN', x: 600, y: 200, w: 42, d: 34, h: 28, top: '#0D9488', label: 'WASHROOM' },
        { id: 'ENTRANCE_EAST', x: 920, y: 260, w: 34, d: 34, h: 32, top: '#1B7A43', label: 'EAST GATE' },
        { id: 'LIFT_WEST', x: 280, y: 310, w: 30, d: 30, h: 46, top: '#0284C7', label: 'LIFT W' },
        { id: 'STAIRS_WEST', x: 340, y: 310, w: 26, d: 26, h: 34, top: '#64748B', label: 'STAIRS' },
        { id: 'ESCALATOR_CENTRAL', x: 520, y: 310, w: 34, d: 30, h: 42, top: '#0EA5E9', label: 'ESCALATOR' },
        { id: 'LIFT_EAST', x: 740, y: 310, w: 30, d: 30, h: 46, top: '#0284C7', label: 'LIFT E' },
      ];

      for (const b of concourseBlocks) {
        const c = mapCoord(b.x, b.y, 0);
        const isStart = b.id === indoorFromNode;
        const isTargetFac = navMode === 'indoor' && b.id === indoorTargetNode;
        draw3DBox(
          ctx,
          c,
          b.w,
          b.d,
          isStart || isTargetFac ? b.h + 12 : b.h,
          {
            top: isTargetFac ? '#EA580C' : isStart ? '#2563EB' : b.top,
            left: isTargetFac ? '#C2410C' : '#1E293B',
            right: isTargetFac ? '#9A3412' : '#0F172A',
            stroke: isTargetFac ? '#FFF7ED' : isStart ? '#93C5FD' : '#FFFFFF',
          },
          cam
        );
      }

      const fobPos = mapCoord(510, 310, 38);
      draw3DBox(
        ctx,
        fobPos,
        290,
        24,
        7,
        { top: '#93C5FD', left: '#3B82F6', right: '#1D4ED8', stroke: '#EFF6FF' },
        cam
      );

      const targetPfY = expectedPlatform === '1' ? 410 : expectedPlatform === '2' ? 510 : 610;
      const visibleCoaches = coaches.slice(0, 10);
      const startX = 240;
      const stepX = 56;
      let targetCoachCenter: Point3D | null = null;

      visibleCoaches.forEach((coach, idx) => {
        const cx3 = mapCoord(startX + idx * stepX, targetPfY - 12, 10);
        const isTarget = navMode === 'coach' && targetCoach?.coachNumber === coach.coachNumber;
        if (isTarget) targetCoachCenter = cx3;

        draw3DBox(
          ctx,
          cx3,
          24,
          16,
          18,
          isTarget
            ? { top: '#FB923C', left: '#EA580C', right: '#9A3412', stroke: '#FFF7ED' }
            : { top: '#334155', left: '#1E293B', right: '#0F172A', stroke: '#94A3B8' },
          cam
        );

        const lp = project3D({ x: cx3.x, y: cx3.y, z: 32 }, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
        ctx.fillStyle = isTarget ? '#EA580C' : '#0F2942';
        ctx.font = isTarget ? 'bold 11px sans-serif' : 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(coach.coachNumber, lp.sx, lp.sy);
      });

      const indoorPts: Point3D[] = (route?.steps || []).map((s) => {
        const nodeZ = s.type === 'LIFT' || s.type === 'ESCALATOR' || s.type === 'FOB' ? 45 : 12;
        return mapCoord(s.x, s.y, nodeZ);
      });

      if (navMode === 'coach' && targetCoachCenter) {
        indoorPts.push({ x: (targetCoachCenter as Point3D).x, y: (targetCoachCenter as Point3D).y + 18, z: 14 });
      }

      if (indoorPts.length >= 2) {
        const projected = indoorPts.map((p) => project3D(p, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy));
        ctx.beginPath();
        ctx.moveTo(projected[0].sx, projected[0].sy);
        for (let i = 1; i < projected.length; i++) ctx.lineTo(projected[i].sx, projected[i].sy);
        ctx.strokeStyle = '#1D4ED8';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        ctx.strokeStyle = '#60A5FA';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        const segIdx = Math.min(indoorPts.length - 2, Math.floor(animProgress * (indoorPts.length - 1)));
        const localT = animProgress * (indoorPts.length - 1) - segIdx;
        const walker: Point3D = {
          x: indoorPts[segIdx].x + (indoorPts[segIdx + 1].x - indoorPts[segIdx].x) * localT,
          y: indoorPts[segIdx].y + (indoorPts[segIdx + 1].y - indoorPts[segIdx].y) * localT,
          z: indoorPts[segIdx].z + (indoorPts[segIdx + 1].z - indoorPts[segIdx].z) * localT + 6,
        };
        const wp = project3D(walker, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
        ctx.beginPath();
        ctx.arc(wp.sx, wp.sy, 11, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(37, 99, 235, 0.25)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(wp.sx, wp.sy, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#2563EB';
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      if (navMode === 'coach' && targetCoachCenter) {
        const cp = project3D(
          { x: (targetCoachCenter as Point3D).x, y: (targetCoachCenter as Point3D).y, z: 54 },
          cam.yaw,
          cam.pitch,
          cam.zoom,
          cam.cx,
          cam.cy
        );
        ctx.fillStyle = '#EA580C';
        ctx.fillRect(cp.sx - 68, cp.sy - 20, 136, 22);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 10.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`COACH ${targetCoach?.coachNumber} STOPS HERE`, cp.sx, cp.sy - 5);
      }

      if (navMode === 'indoor' && activeTargetNode) {
        const target3 = mapCoord(activeTargetNode.x, activeTargetNode.y, 58);
        const tp = project3D(target3, cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
        const destText = `DEST: ${activeTargetNode.label}`.slice(0, 28);
        const badgeW = Math.min(200, Math.max(120, destText.length * 7 + 18));
        ctx.fillStyle = '#EA580C';
        ctx.fillRect(tp.sx - badgeW / 2, tp.sy - 22, badgeW, 22);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(destText, tp.sx, tp.sy - 7);
      }

      for (const b of concourseBlocks) {
        const p = project3D(mapCoord(b.x, b.y, b.h + 12), cam.yaw, cam.pitch, cam.zoom, cam.cx, cam.cy);
        const isStart = b.id === indoorFromNode;
        const isTargetFac = navMode === 'indoor' && b.id === indoorTargetNode;
        ctx.fillStyle = isTargetFac ? '#EA580C' : isStart ? '#1D4ED8' : 'rgba(15, 41, 66, 0.85)';
        ctx.font = 'bold 9.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isStart ? `YOU (${b.label})` : b.label, p.sx, p.sy);
      }
    }

    // Live Canvas Corner HUD showing active station + coordinates
    const hudWidth = Math.min(310, Math.max(220, width - 24));
    ctx.fillStyle = 'rgba(15, 41, 66, 0.88)';
    ctx.fillRect(12, 12, hudWidth, 44);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${stationName} (${stationCode}) · PF ${expectedPlatform}`.slice(0, 38), 20, 30);
    ctx.fillStyle = '#93C5FD';
    ctx.font = '10px sans-serif';
    ctx.fillText(
      (navMode === 'outside'
        ? `GPS: ${userLat.toFixed(4)}, ${userLon.toFixed(4)} (${bearing.cardinal} ${bearing.degrees}°)`
        : navMode === 'indoor'
          ? `Indoor: ${indoorFromNode} → ${activeTargetNode?.label || indoorTargetNode}`
          : `Coach Nav: ${indoorFromNode} → Coach ${targetCoach?.coachNumber || 'Zone'}`
      ).slice(0, 44),
      20,
      46
    );

    ctx.restore();
  }, [
    navMode,
    yaw,
    pitch,
    zoom,
    isInsideStation,
    stationCode,
    stationName,
    stationLat,
    stationLon,
    userLat,
    userLon,
    distanceMeters,
    bearing,
    expectedPlatform,
    coaches,
    targetCoach,
    route,
    indoorFromNode,
    indoorTargetNode,
    activeTargetNode,
    animProgress,
    walkingDemo,
  ]);

  return (
    <div className="space-y-4">
      {/* Interactive Location Status & Quick Zone Simulator */}
      <div className="rs-card p-4 space-y-4 bg-[#F4F7FA]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className={`h-3 w-3 rounded-full ${isInsideStation ? 'bg-[#1B7A43]' : 'bg-[#EA580C]'}`} />
            <div>
              <p className="text-sm font-bold text-[#0F2942]">
                {isInsideStation
                  ? `Inside ${stationName} (${stationCode}) · Coach Position Ready`
                  : `Outside ${stationName} (${stationCode}) · ${(distanceMeters / 1000).toFixed(2)} km ${bearing.cardinal} (${bearing.degrees}°)`}
              </p>
              <p className="text-xs text-slate-600">{gpsStatus}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onRequestGps} className="rs-btn-primary text-xs py-2">
              <LocateFixed className="h-3.5 w-3.5" /> Use Live GPS
            </button>
            <button
              type="button"
              onClick={() => {
                setWalkingDemo(false);
                onSimulateLocation('OUTSIDE');
              }}
              className={`rounded-lg px-3 py-2 text-xs font-semibold border transition ${
                !isInsideStation ? 'bg-[#EA580C] text-white border-[#EA580C]' : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              Outside (1.5 km Out)
            </button>
            <button
              type="button"
              onClick={() => {
                setWalkingDemo(false);
                onSimulateLocation('INSIDE');
              }}
              className={`rounded-lg px-3 py-2 text-xs font-semibold border transition ${
                isInsideStation ? 'bg-[#1B7A43] text-white border-[#1B7A43]' : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              Enter Station (Inside)
            </button>
            {!isInsideStation && (
              <button
                type="button"
                onClick={() => setWalkingDemo((v) => !v)}
                className="rounded-lg bg-[#0F2942] px-3 py-2 text-xs font-semibold text-white hover:bg-[#173C5E] inline-flex items-center gap-1"
              >
                <Play className="h-3.5 w-3.5" /> {walkingDemo ? 'Arriving at Gate...' : 'Auto-Arrive at Gate'}
              </button>
            )}
          </div>
        </div>

        {/* Sub-option 1 Controls: Outside Station (Current Location -> Gate) */}
        {navMode === 'outside' && (
          <div className="grid gap-3 md:grid-cols-12 items-end border-t border-slate-200 pt-3">
            <div className="md:col-span-5">
              <label className="block text-[11px] font-semibold uppercase text-slate-600 mb-1">
                Quick Current Location Preset
              </label>
              <select
                value=""
                onChange={(e) => {
                  const preset = CITY_PRESETS.find((p) => p.label === e.target.value);
                  if (preset) {
                    setWalkingDemo(false);
                    onSetCoordinates(preset.lat, preset.lon, `Location set to ${preset.label} (${preset.note}).`);
                  }
                }}
                className="rs-input py-1.5 text-xs"
              >
                <option value="">Choose a city / landmark...</option>
                {CITY_PRESETS.map((p) => (
                  <option key={p.label} value={p.label}>
                    {p.label} ({p.note})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-7 flex flex-wrap gap-2 items-end">
              <div className="flex-1 min-w-[110px]">
                <label className="block text-[11px] font-semibold uppercase text-slate-600 mb-1">Your Lat</label>
                <input
                  type="number"
                  step="0.0001"
                  value={customLat}
                  onChange={(e) => setCustomLat(e.target.value)}
                  className="rs-input py-1.5 text-xs"
                />
              </div>
              <div className="flex-1 min-w-[110px]">
                <label className="block text-[11px] font-semibold uppercase text-slate-600 mb-1">Your Lon</label>
                <input
                  type="number"
                  step="0.0001"
                  value={customLon}
                  onChange={(e) => setCustomLon(e.target.value)}
                  className="rs-input py-1.5 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const latNum = parseFloat(customLat);
                  const lonNum = parseFloat(customLon);
                  if (!Number.isNaN(latNum) && !Number.isNaN(lonNum)) {
                    setWalkingDemo(false);
                    onSetCoordinates(latNum, lonNum, `Custom GPS coordinates updated (${latNum.toFixed(4)}, ${lonNum.toFixed(4)}).`);
                  }
                }}
                className="rounded-lg bg-[#0F2942] px-3 py-2 text-xs font-semibold text-white hover:bg-[#173C5E]"
              >
                Update Location
              </button>
            </div>
          </div>
        )}

        {/* Sub-option 2 Controls: Indoor Station Facility Search */}
        {navMode === 'indoor' && (
          <div className="space-y-3 border-t border-slate-200 pt-3">
            <div className="grid gap-3 md:grid-cols-12 items-end">
              <div className="md:col-span-4">
                <label htmlFor="indoor-from-select" className="block text-[11px] font-semibold uppercase text-slate-600 mb-1">
                  Your Current Location Inside Station
                </label>
                <select
                  id="indoor-from-select"
                  value={indoorFromNode}
                  onChange={(e) => onChangeIndoorFromNode(e.target.value)}
                  className="rs-input py-1.5 text-xs"
                >
                  {nodes
                    .filter((n) => n.type !== 'FOB')
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.label}
                      </option>
                    ))}
                </select>
              </div>

              <div className="md:col-span-8">
                <label htmlFor="indoor-facility-search" className="block text-[11px] font-semibold uppercase text-slate-600 mb-1">
                  Search Railway Station Facility (Elevators, Washrooms, Food, Waiting, Platforms...)
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    id="indoor-facility-search"
                    type="text"
                    value={facilityQuery}
                    onChange={(e) => setFacilityQuery(e.target.value)}
                    placeholder="Type elevator, washroom, toilet, waiting hall, food, platform..."
                    className="rs-input py-1.5 pl-9 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {FACILITY_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFacilityCategory(cat.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition ${
                    facilityCategory === cat.id
                      ? 'bg-[#0F2942] text-white border-[#0F2942]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 max-h-52 overflow-y-auto pr-1">
              {filteredFacilities.map((fac) => {
                const isSelected = fac.id === indoorTargetNode;
                const isStart = fac.id === indoorFromNode;
                return (
                  <button
                    key={fac.id}
                    type="button"
                    disabled={isStart}
                    onClick={() => onChangeIndoorTargetNode(fac.id)}
                    className={`rounded-lg border p-2.5 text-left transition ${
                      isSelected
                        ? 'border-[#EA580C] bg-orange-50 ring-2 ring-[#EA580C]/25'
                        : isStart
                          ? 'border-slate-200 bg-slate-100 opacity-60 cursor-not-allowed'
                          : 'border-slate-200 bg-white hover:border-[#0F2942]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F2942]">{fac.type.replace('_', ' ')}</span>
                      <span className="text-[10px] font-semibold text-slate-500">{fac.floor}</span>
                    </div>
                    <p className="mt-1 text-xs font-bold text-[#0F2942] truncate">{fac.label}</p>
                    <p className="mt-0.5 text-[10px] font-semibold text-[#1B7A43]">
                      {isStart ? 'Your current location' : isSelected ? 'Navigating here' : 'Tap to navigate →'}
                    </p>
                  </button>
                );
              })}
              {filteredFacilities.length === 0 && (
                <p className="col-span-full text-xs text-slate-500 py-2">
                  No station facility matched &ldquo;{facilityQuery}&rdquo;. Try elevator, washroom, food, waiting, or platform.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Sub-option 3 Controls: Coach Position (Current Indoor Location -> Coach Spot) */}
        {navMode === 'coach' && (
          <div className="grid gap-3 md:grid-cols-12 items-end border-t border-slate-200 pt-3">
            <div className="md:col-span-6">
              <label htmlFor="coach-from-select" className="block text-[11px] font-semibold uppercase text-slate-600 mb-1">
                Your Current Location Inside Station
              </label>
              <select
                id="coach-from-select"
                value={indoorFromNode}
                onChange={(e) => onChangeIndoorFromNode(e.target.value)}
                className="rs-input py-1.5 text-xs"
              >
                {nodes
                  .filter((n) => n.type !== 'FOB')
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.label}
                    </option>
                  ))}
              </select>
            </div>
            <div className="md:col-span-6 text-xs text-slate-600 bg-white rounded-lg border border-slate-200 px-3 py-2">
              {isInsideStation
                ? `Active Coach Position Guide: Directing you to Platform ${expectedPlatform}, Coach ${targetCoach?.coachNumber || 'Zone'} (${targetCoach?.stoppingPosition.zoneLabel || 'Section B'}).`
                : `Previewing Coach ${targetCoach?.coachNumber || 'Zone'} on Platform ${expectedPlatform}. Auto-switches here as soon as you enter within 250m of ${stationCode}.`}
            </div>
          </div>
        )}
      </div>

      {/* Google Maps-Style Turn-by-Turn Banner */}
      <div className="rounded-xl bg-[#0F2942] text-white p-4 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1B7A43]">
            <Navigation className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
              {navMode === 'outside'
                ? 'Outside Station → Gate 3D Navigation'
                : navMode === 'indoor'
                  ? 'Indoor Station Facility Navigation'
                  : 'Coach Position 3D Platform Guidance'}
            </p>
            <h2 className="text-base sm:text-lg font-bold">
              {navMode === 'outside'
                ? `Head ${bearing.cardinal} (${bearing.degrees}°) toward ${stationName} (${stationCode}) Main Gate 1 • ${(distanceMeters / 1000).toFixed(2)} km (~${outdoorEtaMin} min)`
                : navMode === 'indoor'
                  ? `From ${nodes.find((n) => n.id === indoorFromNode)?.label || 'Gate 1'} → ${activeTargetNode?.label || indoorTargetNode}`
                  : `From ${nodes.find((n) => n.id === indoorFromNode)?.label || 'Gate 1'} → Platform ${expectedPlatform} → Coach ${targetCoach?.coachNumber || 'Zone'} (${targetCoach?.stoppingPosition.zoneLabel || 'Platform'})`}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {navMode !== 'outside' && (
            <label className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={accessibleOnly}
                onChange={(e) => onToggleAccessible(e.target.checked)}
                className="rounded border-slate-300"
              />
              <Accessibility className="h-4 w-4 text-sky-300" />
              <span>Lift-Only Route</span>
            </label>
          )}
          <div className="text-right">
            <span className="block text-xl font-extrabold text-[#F97316]">
              {navMode === 'outside' ? `${(distanceMeters / 1000).toFixed(2)} km` : `${route?.totalDistanceMeters ?? 140} m`}
            </span>
            <span className="text-xs text-slate-300">
              {navMode === 'outside' ? `~${outdoorEtaMin} min travel` : `~${route?.estimatedWalkMinutes ?? 3} min walk`}
            </span>
          </div>
        </div>
      </div>

      {/* 3D Interactive Viewport */}
      <div className="rs-card overflow-hidden relative">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#0F2942]">
            <Compass className="h-4 w-4 text-[#EA580C]" />
            <span>3D Interactive Map (Drag to Orbit / Tilt · Buttons to Zoom)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
              className="rounded border border-slate-300 bg-white p-1.5 hover:bg-slate-100"
              aria-label="Zoom In 3D"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
              className="rounded border border-slate-300 bg-white p-1.5 hover:bg-slate-100"
              aria-label="Zoom Out 3D"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setYaw(-28);
                setPitch(52);
                setZoom(1.0);
              }}
              className="rounded border border-slate-300 bg-white p-1.5 hover:bg-slate-100"
              aria-label="Reset 3D Camera"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          className="w-full h-[340px] sm:h-[460px] block cursor-grab active:cursor-grabbing touch-none select-none"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            setDragging(true);
            setLastMouse({ x: e.clientX, y: e.clientY });
          }}
          onPointerMove={(e) => {
            if (!dragging) return;
            const dx = e.clientX - lastMouse.x;
            const dy = e.clientY - lastMouse.y;
            setYaw((y) => y + dx * 0.45);
            setPitch((p) => Math.max(20, Math.min(80, p + dy * 0.35)));
            setLastMouse({ x: e.clientX, y: e.clientY });
          }}
          onPointerUp={(e) => {
            e.currentTarget.releasePointerCapture?.(e.pointerId);
            setDragging(false);
          }}
          onPointerCancel={() => setDragging(false)}
          onPointerLeave={() => setDragging(false)}
        />
      </div>

      {/* Transparency Notice + Turn-by-Turn Instructions */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rs-card p-5 space-y-3">
          <h3 className="font-bold text-[#0F2942] flex items-center gap-2">
            {navMode === 'outside' ? <MapPin className="h-4 w-4 text-[#EA580C]" /> : <Train className="h-4 w-4 text-[#EA580C]" />}
            <span>
              {navMode === 'outside'
                ? 'Approach Directions to Station Gate'
                : navMode === 'indoor'
                  ? `Indoor Step-by-Step Guide to ${activeTargetNode?.label || 'Facility'}`
                  : 'Step-by-Step Coach Boarding Guide'}
            </span>
          </h3>
          <ol className="space-y-2 text-sm text-slate-700">
            {(navMode === 'outside'
              ? outdoorSteps
              : navMode === 'indoor'
                ? route?.instructions || [`Walk from ${indoorFromNode} to ${activeTargetNode?.label || indoorTargetNode}`]
                : [
                    ...(route?.instructions || []),
                    `Board Coach ${targetCoach?.coachNumber || 'your coach'} on Platform ${expectedPlatform} (${targetCoach?.stoppingPosition.zoneLabel || 'Section B'})`,
                  ]
            ).map((step, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0F2942] text-xs font-bold text-white">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="rs-card p-5 space-y-3 bg-[#FFFBEB] border-amber-200 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-bold text-sm">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>3D Map & Verification Notice</span>
          </div>
          <p>
            {isApproximate
              ? `The 3D layout for ${stationName} (${stationCode}) uses Track Tech's approximate schematic indoor GIS graph until official railway indoor CAD mapping is connected.`
              : `Verified indoor station layout active for ${stationName}.`}
          </p>
          <p>
            Station GPS: {stationLat.toFixed(4)}, {stationLon.toFixed(4)} · Your Active Coordinates: {userLat.toFixed(4)}, {userLon.toFixed(4)}.
          </p>
          <a
            href={`https://www.google.com/maps/dir/?api=1&origin=${userLat},${userLon}&destination=${stationLat},${stationLon}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-bold text-[#0F2942] underline"
          >
            Open Live Turn-by-Turn Road Navigation in Google Maps →
          </a>
        </div>
      </div>
    </div>
  );
}
