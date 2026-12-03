'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Accessibility, MapPin, Navigation } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { IndoorEdge, IndoorNode, IndoorRoute, StationIndoorMap } from '@/components/StationIndoorMap';
import { StationAutocomplete } from '@/components/StationAutocomplete';

interface StationMapResponse {
  station: { code: string; name: string };
  isApproximate: boolean;
  verificationWarning: string;
  nodes: IndoorNode[];
  edges: IndoorEdge[];
  route: IndoorRoute | null;
}

function StationNavigationContent() {
  const searchParams = useSearchParams();
  const [stationCode, setStationCode] = useState(searchParams.get('station') || 'NDLS');
  const [fromNode, setFromNode] = useState(searchParams.get('from') || 'ENTRANCE_MAIN');
  const [toNode, setToNode] = useState(searchParams.get('to') || 'PF_3');
  const [accessibleOnly, setAccessibleOnly] = useState(false);
  const [data, setData] = useState<StationMapResponse | null>(null);
  const [error, setError] = useState('');

  const loadMap = useCallback(async () => {
    setError('');
    try {
      const qs = new URLSearchParams({
        from: fromNode,
        to: toNode,
        accessible: String(accessibleOnly),
      });
      const res = await apiFetch<StationMapResponse>(`/stations/${encodeURIComponent(stationCode)}/map?${qs.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to calculate station route');
    }
  }, [stationCode, fromNode, toNode, accessibleOnly]);

  useEffect(() => {
    loadMap();
  }, [loadMap]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F2942] flex items-center gap-2">
          <MapPin className="h-6 w-6 text-[#1B7A43]" /> Interactive Railway Station Navigation
        </h1>
        <p className="text-sm text-slate-600">
          Find walking routes from station entrances and facilities to your boarding platform, including step-free lift paths.
        </p>
      </div>

      <div className="rs-card p-5 grid gap-4 md:grid-cols-12 items-end">
        <div className="md:col-span-3">
          <StationAutocomplete id="nav-station" label="Select Station" value={stationCode} onChange={setStationCode} />
        </div>
        <div className="md:col-span-3">
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Start Location</label>
          <select value={fromNode} onChange={(e) => setFromNode(e.target.value)} className="rs-input">
            {(data?.nodes || []).map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Destination</label>
          <select value={toNode} onChange={(e) => setToNode(e.target.value)} className="rs-input">
            {(data?.nodes || []).map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3 flex flex-col gap-2">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F2942] cursor-pointer">
            <input
              type="checkbox"
              checked={accessibleOnly}
              onChange={(e) => setAccessibleOnly(e.target.checked)}
              className="rounded border-slate-300"
            />
            <Accessibility className="h-4 w-4 text-[#1B7A43]" />
            <span>Accessible / Lift-Only Route</span>
          </label>
          <button type="button" onClick={loadMap} className="rs-btn-primary py-2 text-xs">
            <Navigation className="h-3.5 w-3.5" /> Recalculate Route
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}

      {data && (
        <StationIndoorMap
          stationCode={data.station.code}
          stationName={data.station.name}
          isApproximate={data.isApproximate}
          verificationWarning={data.verificationWarning}
          nodes={data.nodes}
          edges={data.edges}
          route={data.route}
          selectedFrom={fromNode}
          selectedTo={toNode}
          onSelectNode={(nodeId) => setToNode(nodeId)}
        />
      )}
    </div>
  );
}

export default function StationNavigationPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-8">Loading station map...</div>}>
      <StationNavigationContent />
    </Suspense>
  );
}
