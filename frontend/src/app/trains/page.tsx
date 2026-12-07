'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeftRight, Clock, Filter, Search, Train, AlertCircle } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { StationAutocomplete } from '@/components/StationAutocomplete';

interface TrainSearchResult {
  id: string;
  trainNumber: string;
  name: string;
  category: string;
  boardingStation: { code: string; name: string; city: string; platform: string | null };
  alightingStation: { code: string; name: string; city: string; platform: string | null };
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  distanceKm: number;
  runningDays: string[];
  availableClasses: string[];
  estimatedFares: Record<string, number>;
  availabilityNote: string;
  delayMinutes: number;
  delaySource: string;
}

function formatDuration(mins: number) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m`;
}

function TrainsContent() {
  const searchParams = useSearchParams();
  const [from, setFrom] = useState(searchParams.get('from') || '');
  const [to, setTo] = useState(searchParams.get('to') || '');
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [date, setDate] = useState(searchParams.get('date') || new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [travelClass, setTravelClass] = useState(searchParams.get('travelClass') || 'ALL');
  const [category, setCategory] = useState('ALL');
  const [departureSlot, setDepartureSlot] = useState('ALL');
  const [sortBy, setSortBy] = useState('DEPARTURE');

  const [results, setResults] = useState<TrainSearchResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const runSearch = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (from.trim()) params.set('from', from.trim());
      if (to.trim()) params.set('to', to.trim());
      if (q.trim()) params.set('q', q.trim());
      if (date) params.set('date', date);
      if (travelClass !== 'ALL') params.set('travelClass', travelClass);
      if (category !== 'ALL') params.set('category', category);
      if (departureSlot !== 'ALL') params.set('departureSlot', departureSlot);
      params.set('sortBy', sortBy);

      const data = await apiFetch<TrainSearchResult[]>(`/trains/search?${params.toString()}`);
      setResults(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search trains');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [from, to, q, date, travelClass, category, departureSlot, sortBy]);

  useEffect(() => {
    runSearch();
  }, [runSearch]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#0F2942]">Train Search & Discovery</h1>
        <p className="text-sm text-slate-600">Search by source/destination stations, train number, train name, class, or departure slot.</p>
      </div>

      {/* Search Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch();
        }}
        className="rs-card p-5 mb-6"
      >
        <div className="grid gap-3 md:grid-cols-12 items-end">
          <div className="md:col-span-3">
            <StationAutocomplete id="search-from" label="From Station" value={from} onChange={setFrom} placeholder="Any origin (e.g. NDLS)" />
          </div>
          <div className="md:col-span-1 flex justify-center pb-1">
            <button
              type="button"
              onClick={() => {
                setFrom(to);
                setTo(from);
              }}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 hover:bg-slate-100"
              aria-label="Swap stations"
            >
              <ArrowLeftRight className="h-4 w-4 text-[#0F2942]" />
            </button>
          </div>
          <div className="md:col-span-3">
            <StationAutocomplete id="search-to" label="To Station" value={to} onChange={setTo} placeholder="Any destination (e.g. HWH)" />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="search-q" className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
              Train Number / Name
            </label>
            <input
              id="search-q"
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="e.g. 12302 or Rajdhani"
              className="rs-input"
            />
          </div>
          <div className="md:col-span-2">
            <button type="submit" className="rs-btn-accent w-full py-2.5">
              <Search className="h-4 w-4" /> Search
            </button>
          </div>
        </div>

        {/* Filters & Sorting */}
        <div className="mt-4 pt-4 border-t border-slate-200 grid gap-3 sm:grid-cols-2 md:grid-cols-5 items-center">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Journey Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rs-input py-1.5 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Travel Class</label>
            <select value={travelClass} onChange={(e) => setTravelClass(e.target.value)} className="rs-input py-1.5 text-xs">
              <option value="ALL">All Classes</option>
              <option value="1A">1A</option>
              <option value="2A">2A</option>
              <option value="3A">3A</option>
              <option value="SL">SL</option>
              <option value="CC">CC</option>
              <option value="EC">EC</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Train Type</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="rs-input py-1.5 text-xs">
              <option value="ALL">All Types</option>
              <option value="RAJDHANI">Rajdhani</option>
              <option value="SHATABDI">Shatabdi</option>
              <option value="SUPERFAST">Superfast</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Departure Slot</label>
            <select value={departureSlot} onChange={(e) => setDepartureSlot(e.target.value)} className="rs-input py-1.5 text-xs">
              <option value="ALL">Any Time</option>
              <option value="MORNING">Morning (06:00–12:00)</option>
              <option value="AFTERNOON">Afternoon (12:00–18:00)</option>
              <option value="EVENING">Evening (18:00–24:00)</option>
              <option value="NIGHT">Night (00:00–06:00)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
              <Filter className="h-3 w-3" /> Sort By
            </label>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="rs-input py-1.5 text-xs">
              <option value="DEPARTURE">Earliest Departure</option>
              <option value="ARRIVAL">Earliest Arrival</option>
              <option value="DURATION">Shortest Journey</option>
            </select>
          </div>
        </div>
      </form>

      {error && (
        <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 flex items-center gap-3 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rs-card p-6 animate-pulse h-36 bg-slate-100" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="rs-card p-10 text-center">
          <Train className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-lg font-bold text-[#0F2942]">No Trains Found</h2>
          <p className="mt-1 text-sm text-slate-600">
            Try clearing filters or searching major routes like NDLS → HWH, NDLS → BPL, NDLS → MMCT, or CSMT → HWH.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs font-semibold text-slate-500">Showing {results.length} matching train(s)</p>
          {results.map((t) => (
            <div key={t.id} className="rs-card p-5 hover:border-[#0F2942] transition">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-md bg-[#0F2942] px-2.5 py-0.5 text-xs font-bold text-white">
                      {t.trainNumber}
                    </span>
                    <h2 className="text-lg font-bold text-[#0F2942]">{t.name}</h2>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {t.category}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Runs: {t.runningDays.join(', ')} · {t.distanceKm} km
                  </p>
                </div>

                {t.delayMinutes > 0 && (
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                    Reported Delay ({t.delaySource === 'DEMO_SIMULATED' ? 'Demo' : 'Live'}): +{t.delayMinutes}m
                  </span>
                )}
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-3 items-center rounded-xl bg-[#F4F7FA] p-4">
                <div>
                  <p className="text-xl font-extrabold text-[#0F2942]">{t.departureTime}</p>
                  <p className="text-sm font-semibold text-slate-700">
                    {t.boardingStation.name} ({t.boardingStation.code})
                  </p>
                  <p className="text-xs text-slate-500">Expected PF {t.boardingStation.platform || 'TBD'}</p>
                </div>

                <div className="text-center">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{formatDuration(t.durationMinutes)}</span>
                  </div>
                  <div className="my-1 h-0.5 w-full bg-slate-300 relative">
                    <span className="absolute -top-1 left-0 h-2.5 w-2.5 rounded-full bg-[#1B7A43]" />
                    <span className="absolute -top-1 right-0 h-2.5 w-2.5 rounded-full bg-[#EA580C]" />
                  </div>
                  <span className="text-[11px] text-slate-500">{t.availabilityNote}</span>
                </div>

                <div className="sm:text-right">
                  <p className="text-xl font-extrabold text-[#0F2942]">{t.arrivalTime}</p>
                  <p className="text-sm font-semibold text-slate-700">
                    {t.alightingStation.name} ({t.alightingStation.code})
                  </p>
                  <p className="text-xs text-slate-500">Expected PF {t.alightingStation.platform || 'TBD'}</p>
                </div>
              </div>

              {/* Classes & Fares + Actions */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {t.availableClasses.map((cls) => (
                    <Link
                      key={cls}
                      href={`/book?train=${t.trainNumber}&from=${t.boardingStation.code}&to=${t.alightingStation.code}&date=${date}&class=${cls}`}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs hover:border-[#EA580C] hover:bg-orange-50 transition"
                    >
                      <span className="font-bold text-[#0F2942]">{cls}</span>
                      <span className="ml-1.5 font-semibold text-[#1B7A43]">₹{t.estimatedFares[cls]}</span>
                    </Link>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link href={`/trains/${t.trainNumber}`} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-[#0F2942] hover:bg-slate-50">
                    Route & Schedule
                  </Link>
                  <Link href={`/live-tracking?train=${t.trainNumber}`} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-[#0F2942] hover:bg-slate-50">
                    Live Track
                  </Link>
                  <Link
                    href={`/coach-position?train=${t.trainNumber}&station=${t.boardingStation.code}`}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-[#0F2942] hover:bg-slate-50"
                  >
                    Coach Navigation
                  </Link>
                  <Link
                    href={`/book?train=${t.trainNumber}&from=${t.boardingStation.code}&to=${t.alightingStation.code}&date=${date}`}
                    className="rs-btn-accent text-xs py-2"
                  >
                    Book Ticket
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function TrainsPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-8">Loading train search...</div>}>
      <TrainsContent />
    </Suspense>
  );
}
