'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Building2, MapPin, Utensils, Accessibility } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface StationDetail {
  code: string;
  name: string;
  city: string;
  state: string;
  zone: string | null;
  latitude: number;
  longitude: number;
  totalPlatforms: number;
  platforms: Array<{
    id: string;
    platformNumber: string;
    lengthMeters: number;
    directionLabel: string | null;
    isAccessible: boolean;
    hasEscalator: boolean;
    hasLift: boolean;
  }>;
  facilities: Array<{ id: string; type: string; name: string; floorLevel: string; isAccessible: boolean }>;
  foodPartners: Array<{ id: string; name: string; cuisineType: string; rating: number }>;
}

export default function StationDetailPage() {
  const params = useParams<{ code: string }>();
  const [station, setStation] = useState<StationDetail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!params.code) return;
    apiFetch<StationDetail>(`/stations/${params.code}`)
      .then(setStation)
      .catch((err) => setError(err instanceof Error ? err.message : 'Station not found'));
  }, [params.code]);

  if (error) return <div className="mx-auto max-w-4xl px-4 py-12 text-red-700 font-semibold">{error}</div>;
  if (!station) return <div className="mx-auto max-w-4xl px-4 py-12">Loading station details...</div>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="rs-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="rounded bg-[#0F2942] px-2.5 py-1 text-xs font-bold text-white">{station.code}</span>
          <h1 className="mt-2 text-2xl font-bold text-[#0F2942] flex items-center gap-2">
            <Building2 className="h-6 w-6 text-[#EA580C]" />
            {station.name}
          </h1>
          <p className="text-sm text-slate-600">
            {station.city}, {station.state} · Zone: {station.zone || 'IR'} · {station.totalPlatforms} Platforms · GPS: {station.latitude.toFixed(4)}, {station.longitude.toFixed(4)}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/station-navigation?station=${station.code}`} className="rs-btn-green">
            <MapPin className="h-4 w-4" /> Open Station Navigation
          </Link>
          <Link href={`/food?station=${station.code}`} className="rs-btn-accent">
            <Utensils className="h-4 w-4" /> Order Food Here
          </Link>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rs-card p-5">
          <h2 className="font-bold text-[#0F2942] mb-3">Platform Infrastructure</h2>
          <div className="space-y-2.5">
            {station.platforms.map((pf) => (
              <div key={pf.id} className="rounded-lg border border-slate-200 p-3 flex items-center justify-between text-sm">
                <div>
                  <span className="font-bold text-[#0F2942]">Platform {pf.platformNumber}</span>
                  <p className="text-xs text-slate-500">
                    {pf.directionLabel || 'Main Line'} · {pf.lengthMeters}m
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  {pf.hasLift && <span className="rounded bg-sky-100 px-2 py-0.5 font-semibold text-sky-800">Lift</span>}
                  {pf.hasEscalator && <span className="rounded bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">Escalator</span>}
                  {pf.isAccessible && <Accessibility className="h-4 w-4 text-[#1B7A43]" />}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rs-card p-5">
          <h2 className="font-bold text-[#0F2942] mb-3">Station Facilities</h2>
          <div className="space-y-2">
            {station.facilities.map((f) => (
              <div key={f.id} className="flex items-center justify-between rounded-lg bg-[#F4F7FA] px-3 py-2 text-sm">
                <div>
                  <span className="font-semibold text-[#0F2942]">{f.name}</span>
                  <span className="block text-xs text-slate-500">{f.type} · {f.floorLevel}</span>
                </div>
                {f.isAccessible && (
                  <span className="text-xs font-semibold text-[#1B7A43]">Accessible</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
