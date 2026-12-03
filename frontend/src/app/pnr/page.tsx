'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { FileSearch, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface PnrResponse {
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
  checkedAt: string;
}

export default function PnrPage() {
  const [pnr, setPnr] = useState('1234567890');
  const [result, setResult] = useState<PnrResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResult(null);
    if (!/^\d{10}$/.test(pnr.trim())) {
      setError('Please enter a valid 10-digit numeric PNR number.');
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<PnrResponse>(`/bookings/pnr/${pnr.trim()}`);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch PNR status');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F2942]">PNR Status Enquiry</h1>
        <p className="text-sm text-slate-600">
          Verify your 10-digit PNR confirmation, coach/berth allocation, and chart status.
        </p>
      </div>

      <form onSubmit={handleCheck} className="rs-card p-5 flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[220px]">
          <label htmlFor="pnr-input" className="block text-xs font-semibold uppercase text-slate-600 mb-1">
            10-Digit PNR Number
          </label>
          <input
            id="pnr-input"
            type="text"
            maxLength={10}
            value={pnr}
            onChange={(e) => setPnr(e.target.value.replace(/\D/g, ''))}
            placeholder="e.g. 1234567890"
            className="rs-input font-mono text-base tracking-wider"
            required
          />
        </div>
        <button type="submit" disabled={loading} className="rs-btn-primary py-2.5">
          <FileSearch className="h-4 w-4" />
          <span>{loading ? 'Checking...' : 'Check PNR Status'}</span>
        </button>
        <button
          type="button"
          onClick={() => setPnr('2451893201')}
          className="rounded-lg border border-slate-300 px-3 py-2.5 text-xs font-semibold text-[#0F2942] hover:bg-slate-50"
        >
          Use Seeded Booking PNR
        </button>
      </form>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Mode: {result.mode}</span> — {result.disclaimer}
            </div>
          </div>

          <div className="rs-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <span className="text-xs font-semibold uppercase text-slate-500">PNR #{result.pnrNumber}</span>
                <h2 className="text-xl font-bold text-[#0F2942]">
                  {result.trainNumber} — {result.trainName}
                </h2>
                <p className="text-sm text-slate-600">
                  {result.sourceCode} → {result.destinationCode} · Date: {result.journeyDate} · Class: {result.travelClass}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-[#1B7A43]">
                <CheckCircle2 className="h-4 w-4" />
                {result.chartStatus}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Passenger</th>
                    <th className="px-4 py-2.5">Booking Status</th>
                    <th className="px-4 py-2.5">Current Status</th>
                    <th className="px-4 py-2.5">Coach</th>
                    <th className="px-4 py-2.5">Berth</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.passengers.map((p) => (
                    <tr key={p.number}>
                      <td className="px-4 py-3 font-semibold">Passenger {p.number}</td>
                      <td className="px-4 py-3">{p.bookingStatus}</td>
                      <td className="px-4 py-3 font-bold text-[#1B7A43]">{p.currentStatus}</td>
                      <td className="px-4 py-3 font-bold text-[#EA580C]">{p.coach || 'TBD'}</td>
                      <td className="px-4 py-3">{p.berth || 'TBD'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                href={`/coach-position?pnr=${result.pnrNumber}&train=${result.trainNumber}&station=${result.sourceCode}&coach=${result.passengers[0]?.coach || 'B2'}`}
                className="rs-btn-primary text-xs"
              >
                Locate Coach {result.passengers[0]?.coach || 'B2'} on Platform
              </Link>
              <Link href={`/live-tracking?train=${result.trainNumber}`} className="rs-btn-green text-xs">
                Track Train Live
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
