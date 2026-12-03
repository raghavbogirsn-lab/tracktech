'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Compass, FileSearch, MapPin, Navigation } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { CoachFormationView, CoachItem } from '@/components/CoachFormationView';
import { CoachNavigator3D } from '@/components/CoachNavigator3D';
import type { IndoorEdge, IndoorNode, IndoorRoute } from '@/components/StationIndoorMap';

interface PnrLookupData {
  pnrNumber: string;
  mode: string;
  disclaimer: string;
  trainNumber: string;
  trainName: string;
  journeyDate: string;
  sourceCode: string;
  destinationCode: string;
  travelClass: string;
  chartStatus: string;
  passengers: Array<{
    number: number;
    bookingStatus: string;
    currentStatus: string;
    coach: string | null;
    berth: string | null;
  }>;
}

interface CoachPosResponse {
  trainNumber: string;
  trainName: string;
  available: boolean;
  message?: string;
  station: {
    code: string;
    name: string;
    city: string;
    latitude: number;
    longitude: number;
    expectedPlatform: string;
  };
  routeStations: Array<{
    code: string;
    name: string;
    city: string;
    platform: string;
    arrivalTime: string | null;
    departureTime: string | null;
  }>;
  formation: { rakeDirection: string; isVerified: boolean; sourceLabel: string };
  highlightedCoach: CoachItem | null;
  coaches: CoachItem[];
}

interface StationMapResponse {
  isApproximate: boolean;
  nodes: IndoorNode[];
  edges: IndoorEdge[];
  route: IndoorRoute | null;
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function CoachPositionContent() {
  const searchParams = useSearchParams();

  // Step 1: PNR
  const [pnrInput, setPnrInput] = useState(searchParams.get('pnr') || '');
  const [pnrData, setPnrData] = useState<PnrLookupData | null>(null);
  const [pnrError, setPnrError] = useState('');
  const [pnrLoading, setPnrLoading] = useState(false);

  // Step 2: Station & Coach
  const [selectedStation, setSelectedStation] = useState(searchParams.get('station') || '');
  const [selectedCoach, setSelectedCoach] = useState(searchParams.get('coach') || '');
  const [stationConfirmed, setStationConfirmed] = useState(false);
  const [coachData, setCoachData] = useState<CoachPosResponse | null>(null);

  // Step 3: 3D Map & Passenger Location
  const [mapData, setMapData] = useState<StationMapResponse | null>(null);
  const [accessibleOnly, setAccessibleOnly] = useState(false);
  const [indoorFromNode, setIndoorFromNode] = useState('ENTRANCE_MAIN');
  const [userLat, setUserLat] = useState<number>(28.6305);
  const [userLon, setUserLon] = useState<number>(77.2110);
  const [hasCustomLocation, setHasCustomLocation] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('Using default starting location near Delhi (28.6305, 77.2110).');

  const loadCoachAndMap = useCallback(
    async (trainNum: string, stCode: string, coachNum: string, accOnly: boolean, fromNodeId: string) => {
      const qs = new URLSearchParams();
      if (stCode) qs.set('station', stCode);
      if (coachNum) qs.set('coach', coachNum);

      const res = await apiFetch<CoachPosResponse>(`/trains/${encodeURIComponent(trainNum)}/coach-position?${qs.toString()}`);
      setCoachData(res);

      const pfNum = Number(res.station.expectedPlatform || '1');
      const targetPfNode = pfNum >= 4 ? 'PF_4' : pfNum === 3 ? 'PF_3' : pfNum === 2 ? 'PF_2' : 'PF_1';
      const navRes = await apiFetch<StationMapResponse>(
        `/stations/${encodeURIComponent(res.station.code)}/map?from=${encodeURIComponent(fromNodeId)}&to=${targetPfNode}&accessible=${accOnly}`
      );
      setMapData(navRes);
      return res;
    },
    []
  );

  const handleLookupPnr = async (pnrValue: string) => {
    const clean = pnrValue.trim();
    if (!/^\d{10}$/.test(clean)) {
      setPnrError('Please enter a valid 10-digit numeric PNR number.');
      return;
    }

    setPnrLoading(true);
    setPnrError('');
    try {
      const pnrRes = await apiFetch<PnrLookupData>(`/bookings/pnr/${clean}`);
      setPnrData(pnrRes);

      const paxCoach = pnrRes.passengers[0]?.coach || 'B2';
      setSelectedCoach(paxCoach);
      setSelectedStation(pnrRes.sourceCode);
      setStationConfirmed(false);

      const pos = await loadCoachAndMap(pnrRes.trainNumber, pnrRes.sourceCode, paxCoach, accessibleOnly, indoorFromNode);
      if (!hasCustomLocation) {
        setUserLat(Number((pos.station.latitude - 0.012).toFixed(5)));
        setUserLon(Number((pos.station.longitude - 0.008).toFixed(5)));
        setGpsStatus(`Starting coordinates initialized ~1.5 km from ${pos.station.name}. You can change your location or switch stations anytime.`);
      }
    } catch (err) {
      setPnrError(err instanceof Error ? err.message : 'Unable to find PNR');
      setPnrData(null);
      setCoachData(null);
    } finally {
      setPnrLoading(false);
    }
  };

  useEffect(() => {
    const urlPnr = searchParams.get('pnr');
    if (urlPnr && /^\d{10}$/.test(urlPnr)) {
      handleLookupPnr(urlPnr);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleConfirmStation = async (stationCode: string) => {
    if (!pnrData) return;
    setSelectedStation(stationCode);
    // Preserve passenger's current location when switching stations so distance, bearing & 3D map update accurately
    await loadCoachAndMap(pnrData.trainNumber, stationCode, selectedCoach, accessibleOnly, indoorFromNode);
    setStationConfirmed(true);
  };

  const handleChangeIndoorFromNode = async (nodeId: string) => {
    setIndoorFromNode(nodeId);
    if (pnrData && selectedStation) {
      await loadCoachAndMap(pnrData.trainNumber, selectedStation, selectedCoach, accessibleOnly, nodeId);
    }
  };

  const handleToggleAccessible = async (val: boolean) => {
    setAccessibleOnly(val);
    if (pnrData && selectedStation) {
      await loadCoachAndMap(pnrData.trainNumber, selectedStation, selectedCoach, val, indoorFromNode);
    }
  };

  const handleSetCoordinates = useCallback((lat: number, lon: number, statusText: string) => {
    setHasCustomLocation(true);
    setUserLat(lat);
    setUserLon(lon);
    setGpsStatus(statusText);
  }, []);

  const handleSimulateLocation = useCallback(
    (mode: 'OUTSIDE' | 'INSIDE') => {
      if (!coachData) return;
      setHasCustomLocation(true);
      if (mode === 'OUTSIDE') {
        setUserLat(Number((coachData.station.latitude - 0.012).toFixed(5)));
        setUserLon(Number((coachData.station.longitude - 0.008).toFixed(5)));
        setGpsStatus(`Simulated outdoor location (~1.5 km SW of ${coachData.station.code}) — guiding to Station Main Gate.`);
      } else {
        setUserLat(coachData.station.latitude);
        setUserLon(coachData.station.longitude);
        setGpsStatus(`Passenger inside ${coachData.station.name} (${coachData.station.code}) — 3D Indoor Station Coach Guide active.`);
      }
    },
    [coachData]
  );

  const handleRequestGps = () => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setGpsStatus('Browser geolocation is unavailable on this device. Use location presets or coordinates.');
      return;
    }
    setGpsStatus('Requesting GPS location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setHasCustomLocation(true);
        setUserLat(pos.coords.latitude);
        setUserLon(pos.coords.longitude);
        setGpsStatus(`Live GPS active (±${Math.round(pos.coords.accuracy)}m accuracy).`);
      },
      () => {
        setGpsStatus('Location permission denied or unavailable. Use location presets or coordinates.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const distanceMeters = coachData
    ? haversineMeters(userLat, userLon, coachData.station.latitude, coachData.station.longitude)
    : 1500;
  const isInsideStation = distanceMeters <= 250;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F2942] flex items-center gap-2">
          <Compass className="h-6 w-6 text-[#EA580C]" /> Smart 3D Coach Position & Station Navigator
        </h1>
        <p className="text-sm text-slate-600">
          Enter your PNR, choose your boarding station, and follow live 3D guidance from your location to the station gate and directly to your coach stopping spot.
        </p>
      </div>

      {/* Progress Stepper */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className={`rs-card p-3.5 flex items-center gap-3 ${pnrData ? 'border-[#1B7A43] bg-emerald-50/40' : 'border-[#0F2942]'}`}>
          <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white ${pnrData ? 'bg-[#1B7A43]' : 'bg-[#0F2942]'}`}>
            {pnrData ? '✓' : '1'}
          </span>
          <div>
            <p className="text-xs font-bold text-[#0F2942]">Step 1: Enter PNR Number</p>
            <p className="text-[11px] text-slate-600">{pnrData ? `PNR ${pnrData.pnrNumber} (${pnrData.trainNumber})` : 'Identify train & coach'}</p>
          </div>
        </div>
        <div className={`rs-card p-3.5 flex items-center gap-3 ${stationConfirmed ? 'border-[#1B7A43] bg-emerald-50/40' : pnrData ? 'border-[#EA580C]' : 'opacity-60'}`}>
          <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white ${stationConfirmed ? 'bg-[#1B7A43]' : pnrData ? 'bg-[#EA580C]' : 'bg-slate-400'}`}>
            {stationConfirmed ? '✓' : '2'}
          </span>
          <div>
            <p className="text-xs font-bold text-[#0F2942]">Step 2: Choose Station</p>
            <p className="text-[11px] text-slate-600">{stationConfirmed ? `${selectedStation} Selected` : 'Select boarding station'}</p>
          </div>
        </div>
        <div className={`rs-card p-3.5 flex items-center gap-3 ${stationConfirmed ? 'border-[#0F2942]' : 'opacity-60'}`}>
          <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white ${stationConfirmed ? 'bg-[#0F2942]' : 'bg-slate-400'}`}>
            3
          </span>
          <div>
            <p className="text-xs font-bold text-[#0F2942]">Step 3: 3D Guided Navigation</p>
            <p className="text-[11px] text-slate-600">{stationConfirmed ? (isInsideStation ? '3D Indoor Station Map' : '3D Road-to-Gate Map') : 'Awaiting station'}</p>
          </div>
        </div>
      </div>

      {/* STEP 1: PNR FORM */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleLookupPnr(pnrInput);
        }}
        className="rs-card p-5 space-y-3"
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[230px]">
            <label htmlFor="pnr-coach-input" className="block text-xs font-semibold uppercase text-slate-600 mb-1">
              Step 1 — Enter 10-Digit PNR Number
            </label>
            <input
              id="pnr-coach-input"
              type="text"
              maxLength={10}
              value={pnrInput}
              onChange={(e) => setPnrInput(e.target.value.replace(/\D/g, ''))}
              placeholder="e.g. 1234567890"
              className="rs-input font-mono text-base tracking-wider"
              required
            />
          </div>
          <button type="submit" disabled={pnrLoading} className="rs-btn-primary py-2.5">
            <FileSearch className="h-4 w-4" />
            <span>{pnrLoading ? 'Verifying PNR...' : 'Verify PNR & Continue'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPnrInput('1234567890');
              handleLookupPnr('1234567890');
            }}
            className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs font-semibold text-[#0F2942] hover:bg-slate-50"
          >
            Try Sample PNR (1234567890)
          </button>
          <button
            type="button"
            onClick={() => {
              setPnrInput('2451893201');
              handleLookupPnr('2451893201');
            }}
            className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs font-semibold text-[#1B7A43] hover:bg-emerald-50"
          >
            Try Seeded Booking PNR (2451893201)
          </button>
        </div>

        {pnrError && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
            {pnrError}
          </div>
        )}
      </form>

      {/* STEP 2: CHOOSE STATION */}
      {pnrData && coachData && (
        <div className="rs-card p-5 space-y-4 border-[#0F2942]/25">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#1B7A43]">
                <CheckCircle2 className="h-4 w-4" />
                <span>PNR {pnrData.pnrNumber} Verified · {pnrData.trainNumber} {pnrData.trainName}</span>
              </div>
              <p className="text-sm text-slate-600 mt-0.5">
                Assigned Coach: <strong className="text-[#EA580C]">{selectedCoach}</strong> · Berth: <strong>{pnrData.passengers[0]?.berth || 'Confirmed'}</strong> · Date: {pnrData.journeyDate}
              </p>
            </div>
            <span className="rounded bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
              {pnrData.mode}
            </span>
          </div>

          <div>
            <h2 className="text-sm font-bold text-[#0F2942] mb-2.5 flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#EA580C]" />
              Step 2 — Choose Your Boarding Station to Launch 3D Guidance
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {coachData.routeStations.map((st) => {
                const active = stationConfirmed && selectedStation === st.code;
                return (
                  <button
                    key={st.code}
                    type="button"
                    onClick={() => handleConfirmStation(st.code)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-[#1B7A43] bg-emerald-50 ring-2 ring-[#1B7A43]/30'
                        : 'border-slate-200 bg-white hover:border-[#0F2942] hover:bg-[#EEF4FA]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded bg-[#0F2942] px-2 py-0.5 text-xs font-bold text-white">{st.code}</span>
                      <span className="text-[11px] font-semibold text-[#1B7A43]">PF {st.platform}</span>
                    </div>
                    <p className="mt-1.5 font-bold text-sm text-[#0F2942] truncate">{st.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {st.departureTime ? `Dep ${st.departureTime}` : `Arr ${st.arrivalTime}`}
                    </p>
                  </button>
                );
              })}
            </div>

            {!stationConfirmed && (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => handleConfirmStation(selectedStation || pnrData.sourceCode)}
                  className="rs-btn-accent text-xs"
                >
                  <Navigation className="h-3.5 w-3.5" /> Start 3D Guidance for {selectedStation || pnrData.sourceCode}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 3: 3D GUIDED MAP + COACH FORMATION */}
      {stationConfirmed && coachData && coachData.available && mapData && (
        <div className="space-y-6">
          <CoachNavigator3D
            stationCode={coachData.station.code}
            stationName={coachData.station.name}
            stationLat={coachData.station.latitude}
            stationLon={coachData.station.longitude}
            userLat={userLat}
            userLon={userLon}
            isInsideStation={isInsideStation}
            distanceMeters={distanceMeters}
            expectedPlatform={coachData.station.expectedPlatform}
            targetCoach={coachData.highlightedCoach}
            coaches={coachData.coaches}
            nodes={mapData.nodes}
            edges={mapData.edges}
            route={mapData.route}
            isApproximate={mapData.isApproximate}
            accessibleOnly={accessibleOnly}
            indoorFromNode={indoorFromNode}
            onChangeIndoorFromNode={handleChangeIndoorFromNode}
            onToggleAccessible={handleToggleAccessible}
            onSimulateLocation={handleSimulateLocation}
            onSetCoordinates={handleSetCoordinates}
            onRequestGps={handleRequestGps}
            gpsStatus={gpsStatus}
          />

          <CoachFormationView
            trainNumber={coachData.trainNumber}
            trainName={coachData.trainName}
            stationCode={coachData.station.code}
            stationName={coachData.station.name}
            expectedPlatform={coachData.station.expectedPlatform}
            rakeDirection={coachData.formation.rakeDirection}
            isVerified={coachData.formation.isVerified}
            sourceLabel={coachData.formation.sourceLabel}
            coaches={coachData.coaches}
            highlightedCoach={coachData.highlightedCoach}
            onSelectCoach={(c) => {
              setSelectedCoach(c);
              if (pnrData) {
                loadCoachAndMap(pnrData.trainNumber, coachData.station.code, c, accessibleOnly, indoorFromNode);
              }
            }}
          />
        </div>
      )}
    </div>
  );
}

export default function CoachPositionPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-8">Loading 3D coach navigator...</div>}>
      <CoachPositionContent />
    </Suspense>
  );
}
