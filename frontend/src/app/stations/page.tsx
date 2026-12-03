'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2, MapPin, Search } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface StationItem {
  id: string;
  code: string;
  name: string;
  city: string;
  state: string;
  zone: string | null;
  totalPlatforms: number;
  isJunction: boolean;
  hasDetailedMap: boolean;
}

export default function StationsDirectoryPage() {
  const [query, setQuery] = useState('');
  const [stations, setStations] = useState<StationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadStations = async (q = '') => {
    setLoading(true);
    try {
      const data = await apiFetch<StationItem[]>(`/stations/search?q=${encodeURIComponent(q)}`);
      setStations(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStations();
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2942]">Railway Station Directory</h1>
          <p className="text-sm text-slate-600">Explore platforms, facilities, food partners, and indoor station navigation maps.</p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadStations(query);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search station or city..."
            className="rs-input w-64"
          />
          <button type="submit" className="rs-btn-primary">
            <Search className="h-4 w-4" />
          </button>
        </form>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rs-card p-6 h-36 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stations.map((s) => (
            <div key={s.id} className="rs-card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded bg-[#0F2942] px-2.5 py-0.5 text-xs font-bold text-white">{s.code}</span>
                  <span className="text-xs font-semibold text-slate-500">
                    {s.zone || 'IR'} · {s.totalPlatforms} Platforms
                  </span>
                </div>
                <h2 className="mt-3 text-lg font-bold text-[#0F2942] flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[#EA580C]" />
                  {s.name}
                </h2>
                <p className="text-sm text-slate-600">
                  {s.city}, {s.state}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
                <Link href={`/stations/${s.code}`} className="rs-btn-primary text-xs py-2 flex-1">
                  Station Info
                </Link>
                <Link href={`/station-navigation?station=${s.code}`} className="rs-btn-green text-xs py-2 flex-1">
                  <MapPin className="h-3.5 w-3.5" /> Navigate
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
