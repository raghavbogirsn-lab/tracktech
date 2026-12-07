'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Compass, FileSearch, MapPin, Navigation, Search, Train } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { CoachFormationView, CoachItem } from '@/components/CoachFormationView';
import { CoachNavigator3D, CoachNavMode } from '@/components/CoachNavigator3D';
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

function CoachNavigationContent() {
  const searchParams = useSearchParams();

  // Top Step: PNR Number -> auto-fetches train & station info
  const [pnrInput, setPnrInput] = useState(searchParams.get('pnr') || '');
  const [pnrData, setPnrData] = useState<PnrLookupData | null>(null);
  const [pnrError, setPnrError] = useState('');
  const [pnrLoading, setPnrLoading] = useState(false);

  // Active Train, Station & Coach (derived automatically from PNR or URL fallback)
  const [activeTrainNum, setActiveTrainNum] = useState(searchParams.get('train') || '');
  const [selectedStation, setSelectedStation] = useState(searchParams.get('station') || '');
  const [selectedCoach, setSelectedCoach] = useState(searchParams.get('coach') || '');
  const [coachData, setCoachData] = useState<CoachPosResponse | null>(null);

  // 3 Sub-Options: 'outside' | 'indoor' | 'coach'
  const [navMode, setNavMode] = useState<CoachNavMode>('outside');
  const [autoSwitchNotice, setAutoSwitchNotice] = useState('');

  // Indoor routing state & GPS coordinates
  const [mapData, setMapData] = useState<StationMapResponse | null>(null);
  const [accessibleOnly, setAccessibleOnly] = useState(false);
  const [indoorFromNode, setIndoorFromNode] = useState('ENTRANCE_MAIN');
  const [indoorTargetNode, setIndoorTargetNode] = useState('TOILET_MAIN');
  const [userLat, setUserLat] = useState<number>(28.6305);
  const [userLon, setUserLon] = useState<number>(77.2110);
  const [hasCustomLocation, setHasCustomLocation] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('Using default starting location near Delhi (28.6305, 77.2110).');

  const prevIsInsideRef = useRef<boolean | null>(null);
  const lastAutoPnrRef = useRef<string>('');
  const gpsWatchIdRef = useRef<number | null>(null);
  const loadSeqRef = useRef<number>(0);

  const fetchCoachAndMap = useCallback(
    async (
      trainNum: string,
      stCode: string,
      coachNum: string,
      accOnly: boolean,
      fromNodeId: string,
      mode: CoachNavMode,
      targetFacilityId: string
    ) => {
      const qs = new URLSearchParams();
      if (stCode) qs.set('station', stCode);
      if (coachNum) qs.set('coach', coachNum);

      const coachEndpoint = `/trains/${encodeURIComponent(trainNum)}/coach-position?${qs.toString()}`;

      if (mode === 'indoor' && stCode) {
        const mapEndpoint = `/stations/${encodeURIComponent(stCode)}/map?from=${encodeURIComponent(fromNodeId)}&to=${encodeURIComponent(targetFacilityId)}&accessible=${accOnly}`;
        const [res, navRes] = await Promise.all([
          apiFetch<CoachPosResponse>(coachEndpoint),
          apiFetch<StationMapResponse>(mapEndpoint),
        ]);
        return { res, navRes };
      }

      const res = await apiFetch<CoachPosResponse>(coachEndpoint);
      const pfNum = Number(res.station.expectedPlatform || '1');
      const targetPfNode = pfNum >= 4 ? 'PF_4' : pfNum === 3 ? 'PF_3' : pfNum === 2 ? 'PF_2' : 'PF_1';
      const destinationNode = mode === 'indoor' ? targetFacilityId : targetPfNode;

      const navRes = await apiFetch<StationMapResponse>(
        `/stations/${encodeURIComponent(res.station.code)}/map?from=${encodeURIComponent(fromNodeId)}&to=${encodeURIComponent(destinationNode)}&accessible=${accOnly}`
      );
      return { res, navRes };
    },
    []
  );

  const loadCoachAndMap = useCallback(
    async (
      trainNum: string,
      stCode: string,
      coachNum: string,
      accOnly: boolean,
      fromNodeId: string,
      mode: CoachNavMode,
      targetFacilityId: string
    ) => {
      const seq = ++loadSeqRef.current;
      const { res, navRes } = await fetchCoachAndMap(
        trainNum,
        stCode,
        coachNum,
        accOnly,
        fromNodeId,
        mode,
        targetFacilityId
      );
      if (seq === loadSeqRef.current) {
        setCoachData(res);
        setMapData(navRes);
      }
      return res;
    },
    [fetchCoachAndMap]
  );

  const handleLookupPnr = useCallback(
    async (pnrValue: string) => {
      const clean = pnrValue.trim();
      if (!/^\d{10}$/.test(clean)) {
        setPnrError('Please enter a valid 10-digit numeric PNR number.');
        return;
      }

      lastAutoPnrRef.current = clean;
      setPnrLoading(true);
      setPnrError('');
      try {
        const seq = ++loadSeqRef.current;
        const pnrRes = await apiFetch<PnrLookupData>(`/bookings/pnr/${clean}`);
        const paxCoach = pnrRes.passengers[0]?.coach || 'B2';

        const { res, navRes } = await fetchCoachAndMap(
          pnrRes.trainNumber,
          pnrRes.sourceCode,
          paxCoach,
          accessibleOnly,
          indoorFromNode,
          navMode,
          indoorTargetNode
        );

        if (seq !== loadSeqRef.current) return;

        let evalLat = userLat;
        let evalLon = userLon;
        if (!hasCustomLocation) {
          evalLat = Number((res.station.latitude - 0.012).toFixed(5));
          evalLon = Number((res.station.longitude - 0.008).toFixed(5));
        }

        const initialDist = haversineMeters(evalLat, evalLon, res.station.latitude, res.station.longitude);
        const initialInside = initialDist <= 250;
        const initialMode: CoachNavMode = initialInside ? 'coach' : 'outside';

        // Set ref before committing React state so zone auto-switch effect matches cleanly
        prevIsInsideRef.current = initialInside;

        setPnrData(pnrRes);
        setActiveTrainNum(pnrRes.trainNumber);
        setSelectedCoach(paxCoach);
        setSelectedStation(pnrRes.sourceCode);
        if (!hasCustomLocation) {
          setUserLat(evalLat);
          setUserLon(evalLon);
          setGpsStatus(
            `Starting outside ${res.station.name} (~1.5 km SW). Outside Station navigation opened automatically.`
          );
        }
        setCoachData(res);
        setMapData(navRes);
        setNavMode(initialMode);
        setAutoSwitchNotice(
          initialInside
            ? `Detected inside ${res.station.code} (${initialDist} m) — Coach Position navigation started automatically.`
            : `Detected outside ${res.station.code} (${(initialDist / 1000).toFixed(2)} km) — Outside Station navigation opened automatically.`
        );
      } catch (err) {
        setPnrError(err instanceof Error ? err.message : 'Unable to find PNR');
        setPnrData(null);
        setCoachData(null);
      } finally {
        setPnrLoading(false);
      }
    },
    [accessibleOnly, fetchCoachAndMap, hasCustomLocation, indoorFromNode, indoorTargetNode, navMode, userLat, userLon]
  );

  // Auto-search when user enters all 10 digits of PNR
  useEffect(() => {
    const clean = pnrInput.trim();
    if (/^\d{10}$/.test(clean) && clean !== lastAutoPnrRef.current) {
      handleLookupPnr(clean);
    }
  }, [pnrInput, handleLookupPnr]);

  // Initial URL param handling (?pnr=... or ?train=...&station=...)
  useEffect(() => {
    const urlPnr = searchParams.get('pnr');
    const urlTrain = searchParams.get('train');
    const urlStation = searchParams.get('station') || '';
    const urlCoach = searchParams.get('coach') || 'B2';

    if (urlPnr && /^\d{10}$/.test(urlPnr)) {
      handleLookupPnr(urlPnr);
      return;
    }

    if (urlTrain) {
      setActiveTrainNum(urlTrain);
      if (urlStation) setSelectedStation(urlStation);
      if (urlCoach) setSelectedCoach(urlCoach);
      loadCoachAndMap(urlTrain, urlStation, urlCoach, false, 'ENTRANCE_MAIN', 'outside', 'TOILET_MAIN').then(
        (res) => {
          const latOut = Number((res.station.latitude - 0.012).toFixed(5));
          const lonOut = Number((res.station.longitude - 0.008).toFixed(5));
          setUserLat(latOut);
          setUserLon(lonOut);
          prevIsInsideRef.current = false;
          setNavMode('outside');
        }
      ).catch(() => { });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Cleanup GPS watcher on unmount
  useEffect(() => {
    return () => {
      if (gpsWatchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      }
    };
  }, []);

  const distanceMeters = coachData
    ? haversineMeters(userLat, userLon, coachData.station.latitude, coachData.station.longitude)
    : 1500;
  const isInsideStation = distanceMeters <= 250;

  // Automatic switching between Outside Station (<-- >250m) and Coach Position (<-- <=250m)
  useEffect(() => {
    if (!coachData) return;

    if (prevIsInsideRef.current === null) {
      prevIsInsideRef.current = isInsideStation;
      setNavMode(isInsideStation ? 'coach' : 'outside');
      return;
    }

    if (prevIsInsideRef.current !== isInsideStation) {
      prevIsInsideRef.current = isInsideStation;
      if (isInsideStation) {
        setNavMode('coach');
        setAutoSwitchNotice(
          `You entered ${coachData.station.name} (${coachData.station.code}) — Coach Position navigation started automatically.`
        );
        if (activeTrainNum) {
          loadCoachAndMap(
            activeTrainNum,
            coachData.station.code,
            selectedCoach,
            accessibleOnly,
            indoorFromNode,
            'coach',
            indoorTargetNode
          ).catch(() => { });
        }
      } else {
        setNavMode('outside');
        setAutoSwitchNotice(
          `You are outside ${coachData.station.name} (${coachData.station.code}) — Outside Station navigation opened automatically.`
        );
      }
    }
  }, [
    isInsideStation,
    coachData,
    activeTrainNum,
    selectedCoach,
    accessibleOnly,
    indoorFromNode,
    indoorTargetNode,
    loadCoachAndMap,
  ]);

  const handleSelectNavMode = async (mode: CoachNavMode) => {
    setNavMode(mode);
    setAutoSwitchNotice('');
    if (activeTrainNum && coachData) {
      await loadCoachAndMap(
        activeTrainNum,
        coachData.station.code,
        selectedCoach,
        accessibleOnly,
        indoorFromNode,
        mode,
        indoorTargetNode
      );
    }
  };

  const handleSwitchStation = async (stationCode: string) => {
    if (!activeTrainNum) return;
    setSelectedStation(stationCode);
    await loadCoachAndMap(
      activeTrainNum,
      stationCode,
      selectedCoach,
      accessibleOnly,
      indoorFromNode,
      navMode,
      indoorTargetNode
    );
  };

  const handleChangeIndoorFromNode = async (nodeId: string) => {
    setIndoorFromNode(nodeId);
    if (activeTrainNum && selectedStation) {
      await loadCoachAndMap(
        activeTrainNum,
        selectedStation,
        selectedCoach,
        accessibleOnly,
        nodeId,
        navMode,
        indoorTargetNode
      );
    }
  };

  const handleChangeIndoorTargetNode = async (nodeId: string) => {
    setIndoorTargetNode(nodeId);
    if (activeTrainNum && selectedStation) {
      await loadCoachAndMap(
        activeTrainNum,
        selectedStation,
        selectedCoach,
        accessibleOnly,
        indoorFromNode,
        'indoor',
        nodeId
      );
    }
  };

  const handleToggleAccessible = async (val: boolean) => {
    setAccessibleOnly(val);
    if (activeTrainNum && selectedStation) {
      await loadCoachAndMap(
        activeTrainNum,
        selectedStation,
        selectedCoach,
        val,
        indoorFromNode,
        navMode,
        indoorTargetNode
      );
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
        setGpsStatus(
          `Simulated outside location (~1.5 km SW of ${coachData.station.code}) — Outside Station navigation active.`
        );
      } else {
        setUserLat(coachData.station.latitude);
        setUserLon(coachData.station.longitude);
        setGpsStatus(
          `Entered ${coachData.station.name} (${coachData.station.code}) — Coach Position navigation active.`
        );
      }
    },
    [coachData]
  );

  const handleRequestGps = () => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setGpsStatus('Browser geolocation is unavailable on this device. Use location presets or coordinates.');
      return;
    }
    setGpsStatus('Tracking live GPS location...');
    if (gpsWatchIdRef.current !== null) {
      navigator.geolocation.clearWatch(gpsWatchIdRef.current);
    }
    gpsWatchIdRef.current = navigator.geolocation.watchPosition(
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

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F2942] flex items-center gap-2">
          <Compass className="h-6 w-6 text-[#EA580C]" /> Smart 3D Coach Navigation
        </h1>
        <p className="text-sm text-slate-600">
          Enter your PNR number to automatically detect your train and boarding station, then switch seamlessly between Outside Station, Indoor Facility Search, and Coach Position navigation.
        </p>
      </div>

      {/* TOP PNR INPUT -> AUTO-LOADS TRAIN & STATION */}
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
              Enter 10-Digit PNR Number (Auto-Searches Train & Station)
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
            <span>{pnrLoading ? 'Searching PNR...' : 'Search PNR & Navigate'}</span>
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

      {/* AUTO-DETECTED TRAIN + STATION SUMMARY + 3 SUB-OPTIONS */}
      {coachData && coachData.available && mapData && (
        <div className="space-y-6">
          {/* Train & Station Info Auto-Fetched from PNR */}
          <div className="rs-card p-5 space-y-3 border-[#0F2942]/20">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#1B7A43]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {pnrData
                      ? `PNR ${pnrData.pnrNumber} Verified · ${coachData.trainNumber} ${coachData.trainName}`
                      : `${coachData.trainNumber} ${coachData.trainName}`}
                  </span>
                </div>
                <p className="text-sm text-slate-600 mt-0.5">
                  Station: <strong className="text-[#0F2942]">{coachData.station.name} ({coachData.station.code})</strong> · Platform:{' '}
                  <strong className="text-[#1B7A43]">PF {coachData.station.expectedPlatform}</strong> · Coach:{' '}
                  <strong className="text-[#EA580C]">{selectedCoach || coachData.highlightedCoach?.coachNumber || 'B2'}</strong>
                  {pnrData?.passengers[0]?.berth ? ` · Berth ${pnrData.passengers[0].berth}` : ''}
                </p>
              </div>
              {pnrData && (
                <span className="rounded bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
                  {pnrData.mode}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              <span className="text-[11px] font-semibold uppercase text-slate-500 mr-1">Boarding Station:</span>
              {coachData.routeStations.map((st) => {
                const active = (selectedStation || coachData.station.code) === st.code;
                return (
                  <button
                    key={st.code}
                    type="button"
                    onClick={() => handleSwitchStation(st.code)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${active
                        ? 'border-[#0F2942] bg-[#0F2942] text-white'
                        : 'border-slate-200 bg-white text-[#0F2942] hover:bg-slate-50'
                      }`}
                  >
                    {st.code} (PF {st.platform})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Auto-Switch Notification Banner */}
          {autoSwitchNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-[#1B7A43] flex items-center gap-2">
              <Navigation className="h-4 w-4 shrink-0" />
              <span>{autoSwitchNotice}</span>
            </div>
          )}

          {/* 3 SUB-OPTIONS FOR COACH NAVIGATION */}
          <div className="grid gap-3 sm:grid-cols-3" role="tablist" aria-label="Coach Navigation Sub-Options">
            <button
              type="button"
              role="tab"
              aria-selected={navMode === 'outside'}
              onClick={() => handleSelectNavMode('outside')}
              className={`rounded-xl border p-4 text-left transition ${navMode === 'outside'
                  ? 'border-[#EA580C] bg-orange-50/70 ring-2 ring-[#EA580C]/25 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-[#0F2942]'
                }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F2942]">
                  <MapPin className="h-4 w-4 text-[#EA580C]" />
                  1. Outside Station
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${!isInsideStation ? 'bg-[#EA580C] text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                >
                  {!isInsideStation ? `${(distanceMeters / 1000).toFixed(1)} km · Auto` : 'Road → Gate'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Opens automatically outside the station and guides from your current location to Station Gate 1.
              </p>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={navMode === 'indoor'}
              onClick={() => handleSelectNavMode('indoor')}
              className={`rounded-xl border p-4 text-left transition ${navMode === 'indoor'
                  ? 'border-[#0F2942] bg-[#EEF4FA] ring-2 ring-[#0F2942]/20 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-[#0F2942]'
                }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F2942]">
                  <Search className="h-4 w-4 text-[#0284C7]" />
                  2. Indoor Station
                </span>
                <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                  Facility Search
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Search elevators, washrooms, waiting halls, food plaza & navigate from your indoor spot.
              </p>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={navMode === 'coach'}
              onClick={() => handleSelectNavMode('coach')}
              className={`rounded-xl border p-4 text-left transition ${navMode === 'coach'
                  ? 'border-[#1B7A43] bg-emerald-50/70 ring-2 ring-[#1B7A43]/25 shadow-sm'
                  : 'border-slate-200 bg-white hover:border-[#0F2942]'
                }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F2942]">
                  <Train className="h-4 w-4 text-[#1B7A43]" />
                  3. Coach Position
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${isInsideStation ? 'bg-[#1B7A43] text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                >
                  {isInsideStation
                    ? `Active · Coach ${selectedCoach || coachData.highlightedCoach?.coachNumber || 'B2'}`
                    : `PF ${coachData.station.expectedPlatform} · Coach ${selectedCoach || coachData.highlightedCoach?.coachNumber || 'B2'}`}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Starts automatically inside the station and guides from your location right to your coach stopping zone.
              </p>
            </button>
          </div>

          <CoachNavigator3D
            navMode={navMode}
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
            indoorTargetNode={indoorTargetNode}
            onChangeIndoorFromNode={handleChangeIndoorFromNode}
            onChangeIndoorTargetNode={handleChangeIndoorTargetNode}
            onToggleAccessible={handleToggleAccessible}
            onSimulateLocation={handleSimulateLocation}
            onSetCoordinates={handleSetCoordinates}
            onRequestGps={handleRequestGps}
            gpsStatus={gpsStatus}
          />

          {navMode === 'coach' && (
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
                if (activeTrainNum) {
                  loadCoachAndMap(
                    activeTrainNum,
                    coachData.station.code,
                    c,
                    accessibleOnly,
                    indoorFromNode,
                    navMode,
                    indoorTargetNode
                  );
                }
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

export default function CoachPositionPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-8">Loading 3D coach navigation...</div>}>
      <CoachNavigationContent />
    </Suspense>
  );
}
