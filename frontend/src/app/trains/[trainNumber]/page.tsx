'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Train, MapPin, Compass, Ticket, Activity } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface TrainDetailsData {
  trainNumber: string;
  name: string;
  category: string;
  totalDistanceKm: number;
  durationMinutes: number;
  availableClasses: string;
  sourceStation: { code: string; name: string };
  destinationStation: { code: string; name: string };
  runningDays: Array<{ dayOfWeek: string; runs: boolean }>;
  routes: Array<{
    stopSequence: number;
    arrivalTime: string | null;
    departureTime: string | null;
    haltMinutes: number;
    dayNumber: number;
    distanceFromSrcKm: number;
    defaultPlatform: string | null;
    station: { code: string; name: string; city: string };
  }>;
}

export default function TrainDetailsPage() {
  const params = useParams<{ trainNumber: string }>();
  const [train, setTrain] = useState<TrainDetailsData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!params.trainNumber) return;
    apiFetch<TrainDetailsData>(`/trains/${params.trainNumber}`)
      .then(setTrain)
      .catch((err) => setError(err instanceof Error ? err.message : 'Train not found'))
      .finally(() => setLoading(false));
  }, [params.trainNumber]);

  if (loading) return <div className="mx-auto max-w-5xl px-4 py-10">Loading train details...</div>;
  if (error || !train) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center rs-card my-8">
        <p className="text-red-700 font-semibold">{error || 'Train not found'}</p>
        <Link href="/trains" className="rs-btn-primary mt-4">Back to Train Search</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="rs-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="rounded bg-[#0F2942] px-2.5 py-1 text-sm font-bold text-white">{train.trainNumber}</span>
            <h1 className="text-2xl font-bold text-[#0F2942]">{train.name}</h1>
            <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-semibold text-slate-700">{train.category}</span>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            {train.sourceStation.name} ({train.sourceStation.code}) → {train.destinationStation.name} ({train.destinationStation.code}) · {train.totalDistanceKm} km · Classes: {train.availableClasses}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {train.runningDays.map((d) => (
              <span
                key={d.dayOfWeek}
                className={`rounded px-2 py-0.5 text-xs font-semibold ${
                  d.runs ? 'bg-emerald-100 text-[#1B7A43]' : 'bg-slate-100 text-slate-400'
                }`}
              >
                {d.dayOfWeek}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href={`/live-tracking?train=${train.trainNumber}`} className="rs-btn-primary">
            <Activity className="h-4 w-4" /> Live Track
          </Link>
          <Link href={`/coach-position?train=${train.trainNumber}&station=${train.sourceStation.code}`} className="rs-btn-green">
            <Compass className="h-4 w-4" /> Coach Navigation
          </Link>
          <Link
            href={`/book?train=${train.trainNumber}&from=${train.sourceStation.code}&to=${train.destinationStation.code}`}
            className="rs-btn-accent"
          >
            <Ticket className="h-4 w-4" /> Book Now
          </Link>
        </div>
      </div>

      {/* Route & Schedule Table */}
      <div className="rs-card overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 flex items-center gap-2">
          <Train className="h-5 w-5 text-[#0F2942]" />
          <h2 className="font-bold text-[#0F2942]">Complete Route & Station Schedule</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Station</th>
                <th className="px-4 py-3">Arrival</th>
                <th className="px-4 py-3">Departure</th>
                <th className="px-4 py-3">Halt</th>
                <th className="px-4 py-3">Day</th>
                <th className="px-4 py-3">Distance</th>
                <th className="px-4 py-3">Platform</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {train.routes.map((r) => (
                <tr key={r.stopSequence} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-500">{r.stopSequence}</td>
                  <td className="px-4 py-3">
                    <Link href={`/stations/${r.station.code}`} className="font-bold text-[#0F2942] hover:underline">
                      {r.station.name} ({r.station.code})
                    </Link>
                    <span className="block text-xs text-slate-500">{r.station.city}</span>
                  </td>
                  <td className="px-4 py-3 font-semibold">{r.arrivalTime || 'Origin'}</td>
                  <td className="px-4 py-3 font-semibold">{r.departureTime || 'Destination'}</td>
                  <td className="px-4 py-3 text-slate-600">{r.haltMinutes}m</td>
                  <td className="px-4 py-3">Day {r.dayNumber}</td>
                  <td className="px-4 py-3">{r.distanceFromSrcKm} km</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-[#EEF4FA] px-2 py-0.5 text-xs font-bold text-[#0F2942]">
                      PF {r.defaultPlatform || 'TBD'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/station-navigation?station=${r.station.code}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B7A43] hover:underline"
                    >
                      <MapPin className="h-3.5 w-3.5" /> Map
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
