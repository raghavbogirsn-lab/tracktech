'use client';

import React from 'react';
import { Accessibility, ArrowRight, Info, MapPin } from 'lucide-react';

export interface CoachItem {
  id: string;
  coachNumber: string;
  category: string;
  sequenceOrder: number;
  totalSeats: number;
  hasWheelchairAccess: boolean;
  isHighlighted: boolean;
  stoppingPosition: {
    platformNumber: string;
    zoneLabel: string;
    offsetMeters: number;
    nearestFacility: string | null;
    isVerified: boolean;
  };
}

interface Props {
  trainNumber: string;
  trainName: string;
  stationCode: string;
  stationName: string;
  expectedPlatform: string;
  rakeDirection: string;
  isVerified: boolean;
  sourceLabel: string;
  coaches: CoachItem[];
  highlightedCoach: CoachItem | null;
  onSelectCoach?: (coachNumber: string) => void;
}

export function CoachFormationView({
  trainNumber,
  trainName,
  stationCode,
  stationName,
  expectedPlatform,
  rakeDirection,
  isVerified,
  sourceLabel,
  coaches,
  highlightedCoach,
  onSelectCoach,
}: Props) {
  const categoryColors: Record<string, string> = {
    ENGINE: 'bg-[#0F2942] text-white border-[#0F2942]',
    '1AC': 'bg-purple-50 text-purple-900 border-purple-300',
    '2AC': 'bg-sky-50 text-sky-900 border-sky-300',
    '3AC': 'bg-emerald-50 text-emerald-900 border-emerald-300',
    SLEEPER: 'bg-amber-50 text-amber-900 border-amber-300',
    CHAIR_CAR: 'bg-cyan-50 text-cyan-900 border-cyan-300',
    EXEC_CHAIR: 'bg-indigo-50 text-indigo-900 border-indigo-300',
    GENERAL: 'bg-slate-100 text-slate-800 border-slate-300',
    PANTRY: 'bg-orange-50 text-orange-900 border-orange-300',
    SLR: 'bg-slate-200 text-slate-700 border-slate-400',
  };

  return (
    <div className="space-y-6">
      {/* Verification Status Banner */}
      <div
        className={`rounded-lg border p-3.5 text-sm flex items-start gap-3 ${
          isVerified
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : 'border-amber-200 bg-amber-50 text-amber-900'
        }`}
      >
        <Info className="h-5 w-5 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">{sourceLabel}: </span>
          {isVerified
            ? 'Verified by Track Tech operations.'
            : 'Exact live CRIS coach position feed is pending official integration; showing configured rake sequence.'}
        </div>
      </div>

      {/* Highlighted Coach Summary */}
      {highlightedCoach && (
        <div className="rounded-xl border-2 border-[#EA580C] bg-[#FFF7ED] p-5 shadow-sm">
          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">Your Coach</span>
              <p className="text-2xl font-extrabold text-[#0F2942]">{highlightedCoach.coachNumber}</p>
              <span className="text-xs font-medium text-slate-600">{highlightedCoach.category}</span>
            </div>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">Expected Platform</span>
              <p className="text-2xl font-extrabold text-[#1B7A43]">
                Platform {highlightedCoach.stoppingPosition.platformNumber}
              </p>
              <span className="text-xs text-slate-600">
                {stationName} ({stationCode})
              </span>
            </div>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">Stopping Area</span>
              <p className="text-lg font-bold text-[#EA580C]">{highlightedCoach.stoppingPosition.zoneLabel}</p>
              <span className="text-xs text-slate-600">~{highlightedCoach.stoppingPosition.offsetMeters}m from front</span>
            </div>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">Nearest Access</span>
              <p className="text-sm font-bold text-[#0F2942] mt-1">
                {highlightedCoach.stoppingPosition.nearestFacility || 'Platform Concourse'}
              </p>
              <span className="text-xs text-slate-600">Coach #{highlightedCoach.sequenceOrder} of {coaches.length}</span>
            </div>
          </div>
        </div>
      )}

      {/* Horizontal Coach Sequence */}
      <div className="rs-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-bold text-[#0F2942]">
              {trainNumber} — {trainName}
            </h3>
            <p className="text-xs text-slate-500">
              Boarding at {stationName} ({stationCode}) · Platform {expectedPlatform} · Rake Direction: {rakeDirection}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1B7A43]">
            <span>Train Travel Direction</span>
            <ArrowRight className="h-4 w-4" />
          </div>
        </div>

        <div className="overflow-x-auto pb-3">
          <div className="inline-flex items-stretch gap-2 min-w-max">
            {coaches.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCoach?.(c.coachNumber)}
                className={`relative flex flex-col items-center justify-between rounded-lg border-2 px-3.5 py-3 min-w-[78px] transition ${
                  c.isHighlighted
                    ? 'border-[#EA580C] bg-[#EA580C] text-white shadow-md scale-105'
                    : `${categoryColors[c.category] || 'bg-white border-slate-300 text-slate-800'} hover:border-[#0F2942]`
                }`}
              >
                <span className="text-[10px] font-semibold uppercase opacity-80">#{c.sequenceOrder}</span>
                <span className="my-1 text-base font-extrabold">{c.coachNumber}</span>
                <span className="text-[10px] font-medium">{c.category}</span>
                {c.hasWheelchairAccess && (
                  <Accessibility className="mt-1 h-3.5 w-3.5 opacity-80" aria-label="Wheelchair accessible coach" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Platform Map Visualization */}
      <div className="rs-card p-5">
        <h4 className="text-sm font-bold text-[#0F2942] mb-3 flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[#1B7A43]" />
          Platform {expectedPlatform} Stopping Zones & Access Points
        </h4>

        <div className="rounded-xl border border-slate-200 bg-[#F4F7FA] p-4">
          {/* Platform Sections */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center text-xs font-semibold mb-3">
            <div className="rounded-lg bg-white border border-slate-200 p-2.5">
              <span className="block text-[#0F2942]">Section A (Front)</span>
              <span className="text-slate-500">West FOB Lift · Gate 1 Entry</span>
            </div>
            <div className="rounded-lg bg-white border border-slate-200 p-2.5">
              <span className="block text-[#0F2942]">Section B (Middle)</span>
              <span className="text-slate-500">Central Escalator · Waiting Hall</span>
            </div>
            <div className="rounded-lg bg-white border border-slate-200 p-2.5">
              <span className="block text-[#0F2942]">Section C (Rear)</span>
              <span className="text-slate-500">East FOB Lift & Stairs · Exit</span>
            </div>
          </div>

          {/* Track Bar */}
          <div className="overflow-x-auto pb-1">
            <div className="relative min-w-[460px] h-10 rounded-lg bg-[#0F2942] flex items-center justify-between px-3 text-[11px] text-white">
              <span className="shrink-0">Front Buffer (0m)</span>
              <div className="flex gap-1 px-2">
                {coaches.map((c) => (
                  <div
                    key={c.id}
                    title={`${c.coachNumber} (${c.stoppingPosition.zoneLabel})`}
                    className={`h-5 w-5 shrink-0 rounded text-[9px] font-bold flex items-center justify-center ${
                      c.isHighlighted ? 'bg-[#EA580C] text-white ring-2 ring-white' : 'bg-white/20 text-white'
                    }`}
                  >
                    {c.coachNumber.slice(0, 2)}
                  </div>
                ))}
              </div>
              <span className="shrink-0">Rear End (~{coaches.length * 24}m)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
