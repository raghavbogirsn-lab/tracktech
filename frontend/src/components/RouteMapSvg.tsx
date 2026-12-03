'use client';

import React from 'react';
import { Train } from 'lucide-react';

interface StopNode {
  stopSequence: number;
  stationCode: string;
  stationName: string;
  latitude: number;
  longitude: number;
  state: 'COMPLETED' | 'CURRENT' | 'UPCOMING';
  scheduledArrival: string | null;
  scheduledDeparture: string | null;
  estimatedTime: string;
  platform: string | null;
}

export function RouteMapSvg({ stops }: { stops: StopNode[] }) {
  if (!stops || stops.length === 0) return null;

  const lats = stops.map((s) => s.latitude);
  const lons = stops.map((s) => s.longitude);
  const minLat = Math.min(...lats) - 1.2;
  const maxLat = Math.max(...lats) + 1.2;
  const minLon = Math.min(...lons) - 1.5;
  const maxLon = Math.max(...lons) + 1.5;

  const project = (lat: number, lon: number) => {
    const x = 60 + ((lon - minLon) / Math.max(0.1, maxLon - minLon)) * 580;
    const y = 300 - ((lat - minLat) / Math.max(0.1, maxLat - minLat)) * 240;
    return { x, y };
  };

  const points = stops.map((s) => ({ ...s, ...project(s.latitude, s.longitude) }));
  const currentIdx = points.findIndex((p) => p.state === 'CURRENT');

  return (
    <div className="rs-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-bold text-[#0F2942] flex items-center gap-2">
          <Train className="h-4 w-4 text-[#EA580C]" />
          Interactive Railway Route Map
        </h3>
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#1B7A43]" /> Completed
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#EA580C]" /> Current Train
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" /> Remaining
          </span>
        </div>
      </div>

      <svg viewBox="0 0 700 350" className="w-full h-auto rounded-lg bg-[#F4F7FA] border border-slate-200">
        {/* Subtle coordinate grid */}
        <defs>
          <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
            <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#E2E8F0" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="700" height="350" fill="url(#grid)" />

        {/* Route Segments */}
        {points.slice(0, -1).map((pt, idx) => {
          const next = points[idx + 1];
          const isCompleted = currentIdx >= 0 && idx < currentIdx;
          return (
            <line
              key={`${pt.stationCode}-${next.stationCode}`}
              x1={pt.x}
              y1={pt.y}
              x2={next.x}
              y2={next.y}
              stroke={isCompleted ? '#1B7A43' : '#94A3B8'}
              strokeWidth={isCompleted ? 5 : 4}
              strokeDasharray={isCompleted ? undefined : '8 6'}
              strokeLinecap="round"
            />
          );
        })}

        {/* Station Markers */}
        {points.map((pt) => {
          const color =
            pt.state === 'CURRENT'
              ? '#EA580C'
              : pt.state === 'COMPLETED'
              ? '#1B7A43'
              : '#0F2942';
          return (
            <g key={pt.stationCode}>
              {pt.state === 'CURRENT' && (
                <circle cx={pt.x} cy={pt.y} r="16" fill="#EA580C" opacity="0.2">
                  <animate attributeName="r" values="12;20;12" dur="2s" repeatCount="indefinite" />
                </circle>
              )}
              <circle cx={pt.x} cy={pt.y} r={pt.state === 'CURRENT' ? 9 : 6.5} fill={color} stroke="#FFFFFF" strokeWidth="2.5" />
              <rect x={pt.x - 28} y={pt.y - 30} width="56" height="18" rx="4" fill="#0F2942" opacity="0.9" />
              <text x={pt.x} y={pt.y - 17} textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="bold">
                {pt.stationCode}
              </text>
              <text x={pt.x} y={pt.y + 20} textAnchor="middle" fill="#334155" fontSize="9.5" fontWeight="600">
                {pt.estimatedTime}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
