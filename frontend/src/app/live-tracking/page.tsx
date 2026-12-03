'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Activity, AlertTriangle, Clock, RefreshCw, Search, Sparkles } from 'lucide-react';
import { apiFetch, getApiBaseUrl } from '@/lib/api';
import { RouteMapSvg } from '@/components/RouteMapSvg';

interface LiveTrackingResponse {
  train: {
    trainNumber: string;
    name: string;
    category: string;
    sourceCode: string;
    destinationCode: string;
  };
  live: {
    mode: 'LIVE_OFFICIAL' | 'DEMO_SIMULATED' | 'UNAVAILABLE';
    disclaimer: string;
    currentStationCode: string | null;
    lastStationCode: string | null;
    nextStationCode: string | null;
    speedKmph: number | null;
    delayMinutes: number;
    status: string;
    isStale: boolean;
    reportedAt: string;
  };
  prediction: {
    targetStationCode: string;
    scheduledArrival: string;
    officialOperationalUpdate: string | null;
    predictedArrival: string;
    estimatedDelayMinutes: number;
    confidenceScore: number;
    methodologyLabel: string;
    reasoning: string;
    calculatedAt: string;
  };
  routeProgress: Array<{
    stopSequence: number;
    stationCode: string;
    stationName: string;
    latitude: number;
    longitude: number;
    scheduledArrival: string | null;
    scheduledDeparture: string | null;
    estimatedTime: string;
    platform: string | null;
    state: 'COMPLETED' | 'CURRENT' | 'UPCOMING';
  }>;
}

function LiveTrackingContent() {
  const searchParams = useSearchParams();
  const [trainQuery, setTrainQuery] = useState(searchParams.get('train') || '12302');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<LiveTrackingResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [autoStream, setAutoStream] = useState(true);

  const loadLive = useCallback(async (targetTrain: string) => {
    if (!targetTrain.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<LiveTrackingResponse>(
        `/trains/${encodeURIComponent(targetTrain.trim())}/live?date=${encodeURIComponent(date)}`
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch live status');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    loadLive(trainQuery);
  }, [loadLive]); // eslint-disable-line react-hooks/exhaustive-deps

  // Real-time SSE stream subscription
  useEffect(() => {
    if (!autoStream || !data?.train.trainNumber) return;
    const es = new EventSource(`${getApiBaseUrl()}/trains/${data.train.trainNumber}/stream`);
    es.addEventListener('TRAIN_LIVE_UPDATE', (ev) => {
      try {
        const parsed = JSON.parse((ev as MessageEvent).data);
        if (parsed?.data?.live) {
          setData(parsed.data);
        }
      } catch {
        // ignore parse errors
      }
    });
    return () => es.close();
  }, [autoStream, data?.train.trainNumber]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2942]">Live Train Tracking & Delay Prediction</h1>
          <p className="text-sm text-slate-600">Real-time route progress, latest reported station, and Track Tech delay estimation.</p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={autoStream}
            onChange={(e) => setAutoStream(e.target.checked)}
            className="rounded border-slate-300"
          />
          Auto SSE Live Stream
        </label>
      </div>

      {/* Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadLive(trainQuery);
        }}
        className="rs-card p-4 flex flex-wrap gap-3 items-end"
      >
        <div className="flex-1 min-w-[200px]">
          <label htmlFor="live-train" className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            Train Number (e.g. 12302, 12952, 12002, 12622)
          </label>
          <input
            id="live-train"
            type="text"
            value={trainQuery}
            onChange={(e) => setTrainQuery(e.target.value)}
            placeholder="Enter train number..."
            className="rs-input"
            required
          />
        </div>
        <div>
          <label htmlFor="live-date" className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            Journey Date
          </label>
          <input id="live-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rs-input" />
        </div>
        <button type="submit" disabled={loading} className="rs-btn-primary py-2.5">
          <Search className="h-4 w-4" /> Track Train
        </button>
        <button type="button" onClick={() => loadLive(trainQuery)} className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5">
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </form>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}

      {data && (
        <>
          {/* Source / Staleness Banner */}
          <div
            className={`rounded-xl border p-4 flex items-start gap-3 text-sm ${
              data.live.mode === 'LIVE_OFFICIAL'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Source Mode: {data.live.mode}</span>
              {data.live.isStale && <span className="ml-2 rounded bg-red-600 px-2 py-0.5 text-xs text-white">STALE DATA WARNING</span>}
              <p className="mt-0.5">{data.live.disclaimer}</p>
            </div>
          </div>

          {/* Live Status Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rs-card p-5">
              <span className="text-xs font-semibold uppercase text-slate-500">Train</span>
              <p className="mt-1 text-lg font-bold text-[#0F2942]">{data.train.trainNumber} · {data.train.name}</p>
              <span className="text-xs font-semibold text-[#1B7A43]">Status: {data.live.status}</span>
            </div>
            <div className="rs-card p-5">
              <span className="text-xs font-semibold uppercase text-slate-500">Current / Last Station</span>
              <p className="mt-1 text-xl font-extrabold text-[#EA580C]">
                {data.live.currentStationCode || 'Unavailable'}
              </p>
              <span className="text-xs text-slate-600">Next Stop: {data.live.nextStationCode || 'Terminal'}</span>
            </div>
            <div className="rs-card p-5">
              <span className="text-xs font-semibold uppercase text-slate-500">Reported Delay</span>
              <p className="mt-1 text-xl font-extrabold text-[#0F2942]">
                {data.live.delayMinutes === 0 ? 'On Time' : `+${data.live.delayMinutes} min`}
              </p>
              <span className="text-xs text-slate-600">Speed: {data.live.speedKmph ?? '--'} km/h</span>
            </div>
            <div className="rs-card p-5">
              <span className="text-xs font-semibold uppercase text-slate-500">Last Update</span>
              <p className="mt-1 text-sm font-bold text-[#0F2942]">
                {new Date(data.live.reportedAt).toLocaleTimeString()}
              </p>
              <span className="text-xs text-slate-500">{new Date(data.live.reportedAt).toLocaleDateString()}</span>
            </div>
          </div>

          {/* Interactive Route Map + Delay Prediction Engine */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <RouteMapSvg stops={data.routeProgress} />
            </div>

            <div className="rs-card p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#EA580C]" />
                <h2 className="font-bold text-[#0F2942]">Delay Prediction Engine</h2>
              </div>

              <div className="rounded-lg bg-[#F4F7FA] p-3.5 text-xs space-y-2 border border-slate-200">
                <div className="flex justify-between">
                  <span className="text-slate-600">1. Official Scheduled ({data.prediction.targetStationCode}):</span>
                  <span className="font-bold text-[#0F2942]">{data.prediction.scheduledArrival}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">2. Official Operational Update:</span>
                  <span className="font-semibold text-slate-700">
                    {data.prediction.officialOperationalUpdate || 'Not Connected'}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2">
                  <span className="font-semibold text-[#EA580C]">3. Track Tech Predicted Arrival:</span>
                  <span className="font-extrabold text-[#EA580C]">{data.prediction.predictedArrival}</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Estimated Final Delay:</span>
                <span className="font-bold text-[#0F2942]">+{data.prediction.estimatedDelayMinutes} min</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Prediction Confidence:</span>
                <span className="font-bold text-[#1B7A43]">{Math.round(data.prediction.confidenceScore * 100)}%</span>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">{data.prediction.reasoning}</p>
              <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 p-2 rounded border border-amber-200">
                {data.prediction.methodologyLabel}
              </p>
            </div>
          </div>

          {/* Station Timeline */}
          <div className="rs-card p-5">
            <h2 className="font-bold text-[#0F2942] mb-4 flex items-center gap-2">
              <Activity className="h-5 w-5 text-[#1B7A43]" />
              Station-by-Station Progress
            </h2>
            <div className="space-y-3">
              {data.routeProgress.map((stop) => (
                <div
                  key={stop.stopSequence}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5 ${
                    stop.state === 'CURRENT'
                      ? 'border-[#EA580C] bg-orange-50'
                      : stop.state === 'COMPLETED'
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`h-3 w-3 rounded-full ${
                        stop.state === 'CURRENT'
                          ? 'bg-[#EA580C]'
                          : stop.state === 'COMPLETED'
                          ? 'bg-[#1B7A43]'
                          : 'bg-slate-300'
                      }`}
                    />
                    <div>
                      <p className="font-bold text-[#0F2942]">
                        {stop.stationName} ({stop.stationCode})
                      </p>
                      <span className="text-xs text-slate-500">
                        Platform {stop.platform || 'TBD'} · State: {stop.state}
                      </span>
                    </div>
                  </div>
                  <div className="text-right text-xs">
                    <p className="text-slate-500">
                      Scheduled: <span className="font-semibold text-slate-700">{stop.scheduledArrival || stop.scheduledDeparture}</span>
                    </p>
                    <p className="text-[#0F2942] font-bold flex items-center gap-1 justify-end">
                      <Clock className="h-3 w-3" /> Est: {stop.estimatedTime}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function LiveTrackingPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-8">Loading live tracker...</div>}>
      <LiveTrackingContent />
    </Suspense>
  );
}
