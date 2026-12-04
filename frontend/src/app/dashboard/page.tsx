'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Bell,
  Bookmark,
  Compass,
  History,
  LayoutDashboard,
  LifeBuoy,
  LocateFixed,
  MapPin,
  Settings,
  Ticket,
  Train,
  Trash2,
  User,
  Users,
  Utensils,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

type DashTab =
  | 'overview'
  | 'profile'
  | 'bookings'
  | 'upcoming'
  | 'previous'
  | 'live'
  | 'coach'
  | 'saved_stations'
  | 'saved_passengers'
  | 'notifications'
  | 'reminders'
  | 'location'
  | 'food'
  | 'support';

interface DashboardData {
  upcomingJourney: {
    id: string;
    journeyDate: string;
    scheduledDeparture: string;
    coachNumber: string | null;
    seatNumber: string | null;
    platformNumber: string | null;
    status: string;
    train: { trainNumber: string; name: string };
    boardingStation: { code: string; name: string; latitude: number; longitude: number };
    booking?: { bookingReference: string; pnrNumber: string | null } | null;
  } | null;
  upcomingJourneys: Array<{
    id: string;
    journeyDate: string;
    scheduledDeparture: string;
    coachNumber: string | null;
    seatNumber: string | null;
    platformNumber: string | null;
    status: string;
    train: { trainNumber: string; name: string };
    boardingStation: { code: string; name: string; latitude: number; longitude: number };
  }>;
  previousJourneys: Array<{
    id: string;
    journeyDate: string;
    scheduledDeparture: string;
    status: string;
    train: { trainNumber: string; name: string };
    boardingStation: { code: string; name: string };
  }>;
  notifications: Array<{
    id: string;
    type: string;
    title: string;
    message: string;
    isRead: boolean;
    createdAt: string;
  }>;
  savedStations: Array<{ id: string; label: string | null; station: { code: string; name: string; city: string } }>;
  savedPassengers: Array<{ id: string; fullName: string; age: number; gender: string; berthPreference: string | null }>;
  locationPermission: {
    permissionState: string;
    purposeAccepted: boolean;
    manualCity: string | null;
    manualLatitude: number | null;
    manualLongitude: number | null;
    retentionDays: number;
  } | null;
  notificationPreferences: {
    enableInApp: boolean;
    enableWebPush: boolean;
    enableEmail: boolean;
    enableSms: boolean;
    platformChangeAlert: boolean;
    delayAlert: boolean;
    boardingReminder: boolean;
    reminderIntervals: string;
  } | null;
}

interface BookingsBuckets {
  upcoming: Array<{
    id: string;
    bookingReference: string;
    pnrNumber: string | null;
    journeyDate: string;
    travelClass: string;
    totalFare: number;
    status: string;
    paymentStatus: string;
    train: { trainNumber: string; name: string };
    sourceStation: { code: string };
    destinationStation: { code: string };
  }>;
  completed: BookingsBuckets['upcoming'];
  pending: BookingsBuckets['upcoming'];
  cancelled: BookingsBuckets['upcoming'];
}

function PassengerDashboardContent() {
  const searchParams = useSearchParams();
  const { user, refreshUser } = useAuth();
  const initialTab = (searchParams.get('tab') as DashTab) || 'overview';

  const [tab, setTab] = useState<DashTab>(initialTab);
  const [data, setData] = useState<DashboardData | null>(null);
  const [bookings, setBookings] = useState<BookingsBuckets | null>(null);
  const [foodOrders, setFoodOrders] = useState<
    Array<{ id: string; orderReference: string; trainNumber: string; coachNumber: string; totalAmount: number; status: string; partner: { name: string } }>
  >([]);
  const [tickets, setTickets] = useState<
    Array<{ id: string; ticketRef: string; subject: string; status: string; category: string; adminReply: string | null }>
  >([]);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  // Form states
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileHome, setProfileHome] = useState('NDLS');
  const [profileAccess, setProfileAccess] = useState('NONE');

  const [newJourneyTrain, setNewJourneyTrain] = useState('12302');
  const [newJourneyStation, setNewJourneyStation] = useState('NDLS');
  const [newJourneyDate, setNewJourneyDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [newJourneyCoach, setNewJourneyCoach] = useState('B2');
  const [reminderEval, setReminderEval] = useState<{
    distanceToStationKm: number;
    estimatedTravelMin: number;
    stationWalkMin: number;
    riskLevel: string;
    recommendation: string;
  } | null>(null);

  const [savedStationCode, setSavedStationCode] = useState('NDLS');
  const [savedStationLabel, setSavedStationLabel] = useState('Frequent');
  const [paxName, setPaxName] = useState('');
  const [paxAge, setPaxAge] = useState('35');
  const [paxGender, setPaxGender] = useState<'M' | 'F' | 'O'>('M');
  const [paxBerth, setPaxBerth] = useState('LB');

  const [intervalsInput, setIntervalsInput] = useState('60,40,20,15,5');
  const [enablePush, setEnablePush] = useState(true);
  const [enableEmail, setEnableEmail] = useState(true);
  const [enableSms, setEnableSms] = useState(false);

  const [locState, setLocState] = useState<'NOT_ASKED' | 'GRANTED' | 'DENIED' | 'MANUAL_ONLY'>('MANUAL_ONLY');
  const [locCity, setLocCity] = useState('New Delhi');
  const [locLat, setLocLat] = useState('28.6000');
  const [locLon, setLocLon] = useState('77.2100');

  const loadAll = useCallback(async () => {
    if (!user) return;
    try {
      const [dash, bks, fds, tks] = await Promise.all([
        apiFetch<DashboardData>('/passenger/dashboard'),
        apiFetch<BookingsBuckets>('/bookings'),
        apiFetch<typeof foodOrders>('/food/orders'),
        apiFetch<typeof tickets>('/support/tickets'),
      ]);
      setData(dash);
      setBookings(bks);
      setFoodOrders(fds);
      setTickets(tks);

      setProfileName(user.fullName);
      setProfilePhone(user.phone || '');
      setProfileHome(user.profile?.homeStationCode || 'NDLS');
      setProfileAccess(user.profile?.accessibilityNeeds || 'NONE');

      if (dash.notificationPreferences) {
        setIntervalsInput(dash.notificationPreferences.reminderIntervals);
        setEnablePush(dash.notificationPreferences.enableWebPush);
        setEnableEmail(dash.notificationPreferences.enableEmail);
        setEnableSms(dash.notificationPreferences.enableSms);
      }
      if (dash.locationPermission) {
        setLocState(dash.locationPermission.permissionState as typeof locState);
        setLocCity(dash.locationPermission.manualCity || 'New Delhi');
        if (dash.locationPermission.manualLatitude) setLocLat(String(dash.locationPermission.manualLatitude));
        if (dash.locationPermission.manualLongitude) setLocLon(String(dash.locationPermission.manualLongitude));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard');
    }
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14">
        <div className="rs-card p-8 text-center space-y-4">
          <User className="mx-auto h-10 w-10 text-[#0F2942]" />
          <h1 className="text-2xl font-bold text-[#0F2942]">Passenger Dashboard</h1>
          <p className="text-sm text-slate-600">Sign in to view your journeys, PNR bookings, smart reminders, and notifications.</p>
          <Link href="/login" className="rs-btn-primary">Sign In</Link>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: DashTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'bookings', label: 'My Bookings', icon: Ticket },
    { id: 'upcoming', label: 'Upcoming Journeys', icon: Train },
    { id: 'previous', label: 'Previous Journeys', icon: History },
    { id: 'live', label: 'Live Journey', icon: Compass },
    { id: 'coach', label: 'Coach Position', icon: Compass },
    { id: 'saved_stations', label: 'Saved Stations', icon: Bookmark },
    { id: 'saved_passengers', label: 'Saved Passengers', icon: Users },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'reminders', label: 'Reminder Settings', icon: Settings },
    { id: 'location', label: 'Location Settings', icon: LocateFixed },
    { id: 'food', label: 'Food Orders', icon: Utensils },
    { id: 'support', label: 'Support Requests', icon: LifeBuoy },
  ];

  const notify = (text: string) => {
    setMsg(text);
    setError('');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2942]">Welcome to Track Tech, {user.fullName}</h1>
          <p className="text-sm text-slate-600">Centralized railway journey, reminder, and booking companion.</p>
        </div>
        <Link href="/trains" className="rs-btn-accent text-xs">
          Search & Plan New Journey
        </Link>
      </div>

      {msg && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">{msg}</div>}
      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Sidebar (horizontal scrollable tabs on mobile, vertical sidebar on desktop) */}
        <aside className="lg:col-span-3">
          <div className="rs-card p-2 flex overflow-x-auto gap-1.5 lg:flex-col lg:space-y-1 lg:gap-0 lg:overflow-visible">
            {tabs.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex shrink-0 whitespace-nowrap lg:w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs sm:text-sm font-medium transition ${
                    tab === t.id ? 'bg-[#0F2942] text-white font-semibold' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Panel */}
        <div className="lg:col-span-9 space-y-6">
          {tab === 'overview' && data && (
            <>
              {data.upcomingJourney ? (
                <div className="rs-card p-6 bg-gradient-to-br from-[#EEF4FA] to-white border-[#0F2942]/20 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-[#1B7A43] px-3 py-1 text-xs font-bold text-white">
                      {data.upcomingJourney.status}
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      Ref: {data.upcomingJourney.booking?.bookingReference || data.upcomingJourney.id.slice(0, 8)}
                    </span>
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-[#0F2942]">
                      {data.upcomingJourney.train.trainNumber} — {data.upcomingJourney.train.name}
                    </h2>
                    <p className="text-sm text-slate-600">
                      Boarding: {data.upcomingJourney.boardingStation.name} ({data.upcomingJourney.boardingStation.code}) on {data.upcomingJourney.journeyDate}
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-3 rounded-xl bg-white p-4 border border-slate-200 text-center">
                    <div>
                      <span className="text-xs text-slate-500">Departure</span>
                      <p className="text-lg font-extrabold text-[#0F2942]">{data.upcomingJourney.scheduledDeparture}</p>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500">Platform</span>
                      <p className="text-lg font-extrabold text-[#1B7A43]">PF {data.upcomingJourney.platformNumber || 'TBD'}</p>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500">Coach / Seat</span>
                      <p className="text-lg font-extrabold text-[#EA580C]">
                        {data.upcomingJourney.coachNumber || '--'} / {data.upcomingJourney.seatNumber || '--'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/live-tracking?train=${data.upcomingJourney.train.trainNumber}`} className="rs-btn-primary text-xs">
                      Live Track
                    </Link>
                    <Link
                      href={`/coach-position?train=${data.upcomingJourney.train.trainNumber}&station=${data.upcomingJourney.boardingStation.code}&coach=${data.upcomingJourney.coachNumber || 'B2'}`}
                      className="rs-btn-green text-xs"
                    >
                      Find My Coach
                    </Link>
                    <Link href={`/station-navigation?station=${data.upcomingJourney.boardingStation.code}`} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0F2942]">
                      Navigate Station
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="rs-card p-6 text-center space-y-2">
                  <p className="font-bold text-[#0F2942]">No Upcoming Journeys Scheduled</p>
                  <p className="text-sm text-slate-600">Add a journey or book a ticket to activate smart reminders.</p>
                </div>
              )}

              {/* Quick Actions */}
              <div className="grid gap-3 sm:grid-cols-3">
                <Link href="/trains" className="rs-card p-4 hover:border-[#0F2942] transition text-sm font-bold text-[#0F2942]">Search Trains →</Link>
                <Link href="/pnr" className="rs-card p-4 hover:border-[#0F2942] transition text-sm font-bold text-[#0F2942]">Check PNR Status →</Link>
                <Link href="/food" className="rs-card p-4 hover:border-[#0F2942] transition text-sm font-bold text-[#0F2942]">Order Onboard Food →</Link>
              </div>

              {/* Latest Notifications */}
              <div className="rs-card p-5 space-y-3">
                <h3 className="font-bold text-[#0F2942]">Recent Journey Alerts</h3>
                {data.notifications.slice(0, 4).map((n) => (
                  <div key={n.id} className="rounded-lg bg-[#F4F7FA] p-3 text-sm">
                    <div className="flex justify-between text-xs text-slate-500">
                      <span className="font-bold text-[#EA580C]">{n.type}</span>
                      <span>{new Date(n.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="font-bold text-[#0F2942] mt-1">{n.title}</p>
                    <p className="text-slate-600 text-xs mt-0.5">{n.message}</p>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'profile' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiFetch('/passenger/profile', {
                    method: 'PUT',
                    body: JSON.stringify({
                      fullName: profileName,
                      phone: profilePhone || undefined,
                      homeStationCode: profileHome,
                      accessibilityNeeds: profileAccess,
                    }),
                  });
                  await refreshUser();
                  notify('Profile updated successfully.');
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Failed to update profile');
                }
              }}
              className="rs-card p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-[#0F2942]">My Profile</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Full Name</label>
                  <input type="text" value={profileName} onChange={(e) => setProfileName(e.target.value)} className="rs-input" required />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Mobile Number</label>
                  <input type="text" value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} className="rs-input" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Home Station Code</label>
                  <input type="text" value={profileHome} onChange={(e) => setProfileHome(e.target.value.toUpperCase())} className="rs-input" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Accessibility Preference</label>
                  <select value={profileAccess} onChange={(e) => setProfileAccess(e.target.value)} className="rs-input">
                    <option value="NONE">Standard</option>
                    <option value="WHEELCHAIR">Wheelchair / Lift-Only Routes</option>
                    <option value="ELDERLY_ASSIST">Elderly Passenger Assistance</option>
                    <option value="VISUAL_AID">High-Contrast / Screen Reader Aid</option>
                  </select>
                </div>
              </div>
              <button type="submit" className="rs-btn-primary">Save Profile</button>
            </form>
          )}

          {tab === 'bookings' && bookings && (
            <div className="space-y-5">
              {(
                [
                  { label: 'Upcoming Bookings', list: bookings.upcoming },
                  { label: 'Pending Provider Confirmation', list: bookings.pending },
                  { label: 'Completed Journeys', list: bookings.completed },
                  { label: 'Cancelled / Failed Bookings', list: bookings.cancelled },
                ] as const
              ).map((group) => (
                <div key={group.label} className="rs-card p-5 space-y-3">
                  <h2 className="font-bold text-[#0F2942]">{group.label} ({group.list.length})</h2>
                  {group.list.length === 0 ? (
                    <p className="text-xs text-slate-500">No records in this category.</p>
                  ) : (
                    group.list.map((b) => (
                      <div key={b.id} className="rounded-lg border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                        <div>
                          <p className="font-bold text-[#0F2942]">
                            {b.train.trainNumber} {b.train.name} ({b.sourceStation.code} → {b.destinationStation.code})
                          </p>
                          <p className="text-xs text-slate-600">
                            Ref: {b.bookingReference} · PNR: {b.pnrNumber || 'Pending'} · Date: {b.journeyDate} · Class: {b.travelClass} · ₹{b.totalFare}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-slate-100 px-2.5 py-1 text-xs font-bold text-[#0F2942]">{b.status}</span>
                          {b.status === 'CONFIRMED' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/bookings/${b.id}/cancel`, { method: 'POST' });
                                notify(`Booking ${b.bookingReference} cancelled.`);
                                loadAll();
                              }}
                              className="rounded border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'upcoming' && data && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await apiFetch('/passenger/journeys', {
                      method: 'POST',
                      body: JSON.stringify({
                        trainNumber: newJourneyTrain,
                        boardingStationCode: newJourneyStation,
                        journeyDate: newJourneyDate,
                        coachNumber: newJourneyCoach,
                      }),
                    });
                    notify('Journey added and boarding reminders scheduled.');
                    loadAll();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Unable to add journey');
                  }
                }}
                className="rs-card p-5 grid gap-3 sm:grid-cols-5 items-end"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Train No.</label>
                  <input type="text" value={newJourneyTrain} onChange={(e) => setNewJourneyTrain(e.target.value)} className="rs-input" required />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Boarding Code</label>
                  <input type="text" value={newJourneyStation} onChange={(e) => setNewJourneyStation(e.target.value.toUpperCase())} className="rs-input" required />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Date</label>
                  <input type="date" value={newJourneyDate} onChange={(e) => setNewJourneyDate(e.target.value)} className="rs-input" required />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Coach</label>
                  <input type="text" value={newJourneyCoach} onChange={(e) => setNewJourneyCoach(e.target.value.toUpperCase())} className="rs-input" />
                </div>
                <button type="submit" className="rs-btn-primary">Add Journey</button>
              </form>

              <div className="space-y-4">
                {data.upcomingJourneys.map((j) => (
                  <div key={j.id} className="rs-card p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-[#0F2942]">{j.train.trainNumber} — {j.train.name}</h3>
                        <p className="text-xs text-slate-600">
                          {j.boardingStation.name} ({j.boardingStation.code}) · {j.journeyDate} at {j.scheduledDeparture} · PF {j.platformNumber || 'TBD'} · Coach {j.coachNumber || '--'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await apiFetch<typeof reminderEval>(`/passenger/journeys/${j.id}/evaluate-reminder`, {
                            method: 'POST',
                            body: JSON.stringify({ latitude: Number(locLat), longitude: Number(locLon) }),
                          });
                          setReminderEval(res);
                          notify(`Evaluated smart travel readiness for ${j.train.trainNumber}`);
                        }}
                        className="rs-btn-green text-xs"
                      >
                        <LocateFixed className="h-3.5 w-3.5" /> Check Smart Leave-Time
                      </button>
                    </div>
                  </div>
                ))}

                {reminderEval && (
                  <div className="rs-card p-5 border-2 border-[#EA580C] bg-orange-50 text-sm space-y-1">
                    <p className="font-bold text-[#0F2942]">Smart Reminder Evaluation — {reminderEval.riskLevel}</p>
                    <p className="text-slate-700">{reminderEval.recommendation}</p>
                    <p className="text-xs text-slate-600">
                      Distance: {reminderEval.distanceToStationKm} km · Est. Travel: {reminderEval.estimatedTravelMin} min · Station Walk: {reminderEval.stationWalkMin} min
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'previous' && data && (
            <div className="rs-card p-5 space-y-3">
              <h2 className="font-bold text-[#0F2942]">Previous Journeys</h2>
              {data.previousJourneys.length === 0 ? (
                <p className="text-sm text-slate-500">No completed or past journeys recorded yet.</p>
              ) : (
                data.previousJourneys.map((j) => (
                  <div key={j.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                    <p className="font-bold text-[#0F2942]">{j.train.trainNumber} — {j.train.name}</p>
                    <p className="text-xs text-slate-600">{j.boardingStation.code} · {j.journeyDate} · {j.status}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'live' && (
            <div className="rs-card p-6 space-y-3">
              <h2 className="font-bold text-[#0F2942]">Live Journey Tracker</h2>
              <p className="text-sm text-slate-600">Jump straight to live telemetry and delay prediction for your active train.</p>
              <Link
                href={`/live-tracking?train=${data?.upcomingJourney?.train.trainNumber || '12302'}`}
                className="rs-btn-primary"
              >
                Open Live Tracker ({data?.upcomingJourney?.train.trainNumber || '12302'})
              </Link>
            </div>
          )}

          {tab === 'coach' && (
            <div className="rs-card p-6 space-y-3">
              <h2 className="font-bold text-[#0F2942]">Coach Stopping Position</h2>
              <p className="text-sm text-slate-600">Inspect where your coach stops on your boarding platform.</p>
              <Link
                href={`/coach-position?train=${data?.upcomingJourney?.train.trainNumber || '12302'}&station=${data?.upcomingJourney?.boardingStation.code || 'NDLS'}&coach=${data?.upcomingJourney?.coachNumber || 'B2'}`}
                className="rs-btn-green"
              >
                Locate Coach {data?.upcomingJourney?.coachNumber || 'B2'}
              </Link>
            </div>
          )}

          {tab === 'saved_stations' && data && (
            <div className="rs-card p-5 space-y-4">
              <h2 className="font-bold text-[#0F2942]">Saved Stations</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/passenger/saved-stations', {
                    method: 'POST',
                    body: JSON.stringify({ stationCode: savedStationCode, label: savedStationLabel }),
                  });
                  notify('Station saved.');
                  loadAll();
                }}
                className="flex flex-wrap gap-2"
              >
                <input type="text" value={savedStationCode} onChange={(e) => setSavedStationCode(e.target.value.toUpperCase())} placeholder="Code (e.g. HWH)" className="rs-input w-36" required />
                <input type="text" value={savedStationLabel} onChange={(e) => setSavedStationLabel(e.target.value)} placeholder="Label" className="rs-input w-48" />
                <button type="submit" className="rs-btn-primary">Save Station</button>
              </form>
              <div className="space-y-2">
                {data.savedStations.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm">
                    <div>
                      <span className="font-bold text-[#0F2942]">{s.station.name} ({s.station.code})</span>
                      <span className="ml-2 text-xs text-slate-500">{s.label}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link href={`/station-navigation?station=${s.station.code}`} className="text-xs font-semibold text-[#1B7A43]">Navigate</Link>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/passenger/saved-stations/${s.id}`, { method: 'DELETE' });
                          loadAll();
                        }}
                        className="text-red-600 p-1"
                        aria-label="Remove saved station"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'saved_passengers' && data && (
            <div className="rs-card p-5 space-y-4">
              <h2 className="font-bold text-[#0F2942]">Saved Co-Passengers</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/passenger/saved-passengers', {
                    method: 'POST',
                    body: JSON.stringify({ fullName: paxName, age: Number(paxAge), gender: paxGender, berthPreference: paxBerth }),
                  });
                  setPaxName('');
                  notify('Saved passenger added.');
                  loadAll();
                }}
                className="grid gap-2 sm:grid-cols-5"
              >
                <input type="text" value={paxName} onChange={(e) => setPaxName(e.target.value)} placeholder="Full Name" className="rs-input sm:col-span-2" required />
                <input type="number" value={paxAge} onChange={(e) => setPaxAge(e.target.value)} className="rs-input" min={1} max={120} required />
                <select value={paxGender} onChange={(e) => setPaxGender(e.target.value as 'M' | 'F' | 'O')} className="rs-input">
                  <option value="M">M</option>
                  <option value="F">F</option>
                  <option value="O">O</option>
                </select>
                <button type="submit" className="rs-btn-primary">Save</button>
              </form>
              <div className="space-y-2">
                {data.savedPassengers.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm">
                    <span><strong>{p.fullName}</strong> · {p.age} yrs ({p.gender}) · Pref: {p.berthPreference || 'NONE'}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/passenger/saved-passengers/${p.id}`, { method: 'DELETE' });
                        loadAll();
                      }}
                      className="text-red-600 p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'notifications' && data && (
            <div className="rs-card p-5 space-y-3">
              <h2 className="font-bold text-[#0F2942]">Notifications & Operational Alerts</h2>
              {data.notifications.map((n) => (
                <div key={n.id} className={`rounded-lg border p-3.5 text-sm ${n.isRead ? 'bg-white border-slate-200' : 'bg-[#EEF4FA] border-[#0F2942]/30'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#EA580C]">{n.type}</span>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/passenger/notifications/${n.id}/read`, { method: 'PATCH' });
                          loadAll();
                        }}
                        className="text-xs font-semibold text-[#0F2942] hover:underline"
                      >
                        Mark Read
                      </button>
                    )}
                  </div>
                  <p className="font-bold text-[#0F2942] mt-1">{n.title}</p>
                  <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'reminders' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const intervals = intervalsInput.split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !Number.isNaN(n) && n > 0);
                await apiFetch('/passenger/notifications/preferences', {
                  method: 'POST',
                  body: JSON.stringify({
                    enableWebPush: enablePush,
                    enableEmail: enableEmail,
                    enableSms: enableSms,
                    reminderIntervals: intervals,
                  }),
                });
                notify('Reminder intervals and notification channels saved.');
                loadAll();
              }}
              className="rs-card p-6 space-y-4"
            >
              <h2 className="font-bold text-[#0F2942]">Smart Reminder Settings</h2>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Reminder Intervals (minutes before departure, comma-separated)
                </label>
                <input type="text" value={intervalsInput} onChange={(e) => setIntervalsInput(e.target.value)} className="rs-input" />
              </div>
              <div className="space-y-2 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" checked={enablePush} onChange={(e) => setEnablePush(e.target.checked)} /> Enable Web Push Notifications</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={enableEmail} onChange={(e) => setEnableEmail(e.target.checked)} /> Enable Email Journey Alerts</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={enableSms} onChange={(e) => setEnableSms(e.target.checked)} /> Enable SMS Alerts (Requires Authorized SMS Provider)</label>
              </div>
              <button type="submit" className="rs-btn-primary">Save Preferences</button>
            </form>
          )}

          {tab === 'location' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/passenger/location-permission', {
                  method: 'POST',
                  body: JSON.stringify({
                    permissionState: locState,
                    purposeAccepted: locState !== 'DENIED',
                    manualCity: locCity,
                    manualLatitude: Number(locLat),
                    manualLongitude: Number(locLon),
                  }),
                });
                notify('Location privacy preferences updated.');
                loadAll();
              }}
              className="rs-card p-6 space-y-4"
            >
              <h2 className="font-bold text-[#0F2942]">Location Privacy & Manual City Settings</h2>
              <p className="text-xs text-slate-600">
                Track Tech only uses your location to estimate travel duration to your boarding station and remind you to leave on time. You may select Manual Only or Disabled anytime.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Permission Mode</label>
                  <select value={locState} onChange={(e) => setLocState(e.target.value as typeof locState)} className="rs-input">
                    <option value="MANUAL_ONLY">Manual City / Coordinates Only</option>
                    <option value="GRANTED">Browser Geolocation Permitted</option>
                    <option value="DENIED">Disabled (Schedule Reminders Only)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Manual City</label>
                  <input type="text" value={locCity} onChange={(e) => setLocCity(e.target.value)} className="rs-input" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Latitude</label>
                  <input type="text" value={locLat} onChange={(e) => setLocLat(e.target.value)} className="rs-input" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Longitude</label>
                  <input type="text" value={locLon} onChange={(e) => setLocLon(e.target.value)} className="rs-input" />
                </div>
              </div>
              <button type="submit" className="rs-btn-primary">Save Privacy Settings</button>
            </form>
          )}

          {tab === 'food' && (
            <div className="rs-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-[#0F2942]">Onboard Food Orders</h2>
                <Link href="/food" className="rs-btn-accent text-xs">Order Food</Link>
              </div>
              {foodOrders.length === 0 ? (
                <p className="text-sm text-slate-500">No food orders placed yet.</p>
              ) : (
                foodOrders.map((o) => (
                  <div key={o.id} className="rounded-lg border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <p className="font-bold text-[#0F2942]">{o.orderReference} — {o.partner.name}</p>
                      <p className="text-xs text-slate-600">Train {o.trainNumber} · Coach {o.coachNumber} · ₹{o.totalAmount}</p>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-[#1B7A43]">{o.status}</span>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'support' && (
            <div className="rs-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-[#0F2942]">My Support Requests</h2>
                <Link href="/contact" className="rs-btn-primary text-xs">New Support Ticket</Link>
              </div>
              {tickets.length === 0 ? (
                <p className="text-sm text-slate-500">No support requests submitted.</p>
              ) : (
                tickets.map((t) => (
                  <div key={t.id} className="rounded-lg border border-slate-200 p-3.5 text-sm">
                    <div className="flex justify-between">
                      <span className="font-bold text-[#0F2942]">{t.ticketRef} — {t.subject}</span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold">{t.status}</span>
                    </div>
                    {t.adminReply && <p className="mt-1 text-xs text-[#1B7A43]">Admin Reply: {t.adminReply}</p>}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PassengerDashboardPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-8">Loading passenger dashboard...</div>}>
      <PassengerDashboardContent />
    </Suspense>
  );
}
