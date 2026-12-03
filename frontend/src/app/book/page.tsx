'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Plus, ShieldAlert, Ticket, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { StationAutocomplete } from '@/components/StationAutocomplete';

interface PassengerFormRow {
  name: string;
  age: string;
  gender: 'M' | 'F' | 'O';
  berthPreference: string;
}

interface BookingInitiatedResponse {
  booking: {
    id: string;
    bookingReference: string;
    pnrNumber: string | null;
    status: string;
    paymentStatus: string;
    totalFare: number;
    providerMode: string;
    journeyDate: string;
    travelClass: string;
    train: { trainNumber: string; name: string };
    sourceStation: { code: string; name: string };
    destinationStation: { code: string; name: string };
  };
  integrationNotice: string;
}

function BookTicketContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const [trainNumber, setTrainNumber] = useState(searchParams.get('train') || '12302');
  const [from, setFrom] = useState(searchParams.get('from') || 'NDLS');
  const [to, setTo] = useState(searchParams.get('to') || 'HWH');
  const [date, setDate] = useState(searchParams.get('date') || new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [travelClass, setTravelClass] = useState(searchParams.get('class') || '3A');
  const [passengers, setPassengers] = useState<PassengerFormRow[]>([
    { name: '', age: '28', gender: 'M', berthPreference: 'SL' },
  ]);

  const [initiated, setInitiated] = useState<BookingInitiatedResponse | null>(null);
  const [confirmed, setConfirmed] = useState<BookingInitiatedResponse['booking'] | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user && passengers[0]?.name === '') {
      setPassengers([{ name: user.fullName, age: '28', gender: 'M', berthPreference: 'SL' }]);
    }
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleInitiate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const idempotencyKey = `rs-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await apiFetch<BookingInitiatedResponse>('/bookings/initiate', {
        method: 'POST',
        body: JSON.stringify({
          trainIdOrNumber: trainNumber.trim(),
          sourceCode: from.trim().toUpperCase(),
          destinationCode: to.trim().toUpperCase(),
          journeyDate: date,
          travelClass,
          idempotencyKey,
          passengers: passengers.map((p) => ({
            name: p.name.trim(),
            age: Number(p.age),
            gender: p.gender,
            berthPreference: p.berthPreference,
          })),
        }),
      });
      setInitiated(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initiate booking');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmSandbox = async (outcome: 'CONFIRMED' | 'FAILED') => {
    if (!initiated) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await apiFetch<BookingInitiatedResponse['booking']>(
        `/bookings/${initiated.booking.id}/confirm-demo`,
        {
          method: 'POST',
          body: JSON.stringify({ outcome }),
        }
      );
      setConfirmed(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sandbox confirmation failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14">
        <div className="rs-card p-8 text-center space-y-4">
          <Ticket className="mx-auto h-10 w-10 text-[#EA580C]" />
          <h1 className="text-2xl font-bold text-[#0F2942]">Sign In to Book Railway Tickets</h1>
          <p className="text-sm text-slate-600">
            Passenger bookings require a verified account to manage PNRs, reminders, and boarding security.
          </p>
          <div className="flex justify-center gap-3">
            <Link href="/login" className="rs-btn-primary">Sign In</Link>
            <Link href="/register" className="rs-btn-accent">Register</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F2942] flex items-center gap-2">
          <Ticket className="h-6 w-6 text-[#EA580C]" /> Railway Ticket Booking
        </h1>
        <p className="text-sm text-slate-600">
          Integration-ready IRCTC booking flow. Bookings remain in Pending Provider state until confirmed.
        </p>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 flex items-start gap-2.5">
        <ShieldAlert className="h-5 w-5 shrink-0" />
        <div>
          <span className="font-bold">Authorized Provider Integration Notice:</span> Live ticketing requires official IRCTC B2B API credentials (`IRCTC_API_KEY`, `IRCTC_PARTNER_ID`). Without those credentials, bookings proceed in clearly marked Demo Sandbox mode.
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}

      {confirmed ? (
        <div className="rs-card p-6 space-y-4 border-2 border-[#1B7A43]">
          <div className="flex items-center gap-2 text-[#1B7A43]">
            <CheckCircle2 className="h-6 w-6" />
            <h2 className="text-xl font-bold">Booking {confirmed.status}</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 text-sm bg-[#F4F7FA] p-4 rounded-xl">
            <div>
              <span className="text-xs text-slate-500">Booking Ref</span>
              <p className="font-bold text-[#0F2942]">{confirmed.bookingReference}</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">PNR Number</span>
              <p className="font-bold text-[#EA580C]">{confirmed.pnrNumber || 'N/A (Failed)'}</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Total Fare / Payment</span>
              <p className="font-bold text-[#1B7A43]">₹{confirmed.totalFare} ({confirmed.paymentStatus})</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/dashboard?tab=bookings" className="rs-btn-primary">
              View in My Bookings
            </Link>
            <Link href="/dashboard" className="rs-btn-green">
              Open Smart Journey Reminders
            </Link>
          </div>
        </div>
      ) : initiated ? (
        <div className="rs-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#0F2942]">Step 2: Provider Confirmation ({initiated.booking.bookingReference})</h2>
          <p className="text-sm text-slate-600">{initiated.integrationNotice}</p>
          <div className="rounded-xl bg-[#F4F7FA] p-4 grid gap-3 sm:grid-cols-3 text-sm">
            <div>
              <span className="text-xs text-slate-500">Train</span>
              <p className="font-bold text-[#0F2942]">{initiated.booking.train.trainNumber} — {initiated.booking.train.name}</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Route & Class</span>
              <p className="font-bold">{initiated.booking.sourceStation.code} → {initiated.booking.destinationStation.code} ({initiated.booking.travelClass})</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Payable Amount</span>
              <p className="text-lg font-extrabold text-[#1B7A43]">₹{initiated.booking.totalFare}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button type="button" onClick={() => handleConfirmSandbox('CONFIRMED')} disabled={submitting} className="rs-btn-green">
              Approve & Confirm in Demo Sandbox
            </button>
            <button type="button" onClick={() => handleConfirmSandbox('FAILED')} disabled={submitting} className="rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100">
              Simulate Payment Failure
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleInitiate} className="rs-card p-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-5">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Train No.</label>
              <input type="text" value={trainNumber} onChange={(e) => setTrainNumber(e.target.value)} className="rs-input" required />
            </div>
            <div>
              <StationAutocomplete id="bk-from" label="From" value={from} onChange={setFrom} />
            </div>
            <div>
              <StationAutocomplete id="bk-to" label="To" value={to} onChange={setTo} />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rs-input" required />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Class</label>
              <select value={travelClass} onChange={(e) => setTravelClass(e.target.value)} className="rs-input">
                <option value="1A">1A</option>
                <option value="2A">2A</option>
                <option value="3A">3A</option>
                <option value="SL">SL</option>
                <option value="CC">CC</option>
                <option value="EC">EC</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0F2942]">Passenger Details</h2>
              {passengers.length < 6 && (
                <button
                  type="button"
                  onClick={() => setPassengers([...passengers, { name: '', age: '30', gender: 'F', berthPreference: 'LB' }])}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B7A43] hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Passenger
                </button>
              )}
            </div>

            {passengers.map((p, idx) => (
              <div key={idx} className="grid gap-3 sm:grid-cols-12 items-end rounded-lg bg-[#F4F7FA] p-3">
                <div className="sm:col-span-5">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={p.name}
                    onChange={(e) => {
                      const next = [...passengers];
                      next[idx].name = e.target.value;
                      setPassengers(next);
                    }}
                    placeholder="Passenger Name"
                    className="rs-input"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Age</label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    required
                    value={p.age}
                    onChange={(e) => {
                      const next = [...passengers];
                      next[idx].age = e.target.value;
                      setPassengers(next);
                    }}
                    className="rs-input"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Gender</label>
                  <select
                    value={p.gender}
                    onChange={(e) => {
                      const next = [...passengers];
                      next[idx].gender = e.target.value as 'M' | 'F' | 'O';
                      setPassengers(next);
                    }}
                    className="rs-input"
                  >
                    <option value="M">Male</option>
                    <option value="F">Female</option>
                    <option value="O">Other</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Berth</label>
                  <select
                    value={p.berthPreference}
                    onChange={(e) => {
                      const next = [...passengers];
                      next[idx].berthPreference = e.target.value;
                      setPassengers(next);
                    }}
                    className="rs-input"
                  >
                    <option value="NONE">No Pref</option>
                    <option value="LB">Lower</option>
                    <option value="MB">Middle</option>
                    <option value="UB">Upper</option>
                    <option value="SL">Side Lower</option>
                    <option value="SU">Side Upper</option>
                  </select>
                </div>
                <div className="sm:col-span-1">
                  {passengers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setPassengers(passengers.filter((_, i) => i !== idx))}
                      className="rounded-lg p-2.5 text-red-600 hover:bg-red-100"
                      aria-label="Remove passenger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <button type="submit" disabled={submitting} className="rs-btn-accent w-full py-3">
            {submitting ? 'Initiating Booking...' : 'Review & Initiate Booking'}
          </button>
        </form>
      )}
    </div>
  );
}

export default function BookPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-4xl px-4 py-8">Loading booking workflow...</div>}>
      <BookTicketContent />
    </Suspense>
  );
}
