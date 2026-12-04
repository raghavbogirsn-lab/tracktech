'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  Compass,
  FileText,
  Layers,
  Lock,
  Plug,
  Route,
  ShieldAlert,
  ShieldCheck,
  Train,
  Users,
  Utensils,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

type AdminTab =
  | 'overview'
  | 'trains'
  | 'stations'
  | 'platforms'
  | 'routes'
  | 'coaches'
  | 'bookings'
  | 'notifications'
  | 'users'
  | 'food'
  | 'integrations'
  | 'logs'
  | 'security';

interface AdminOverview {
  metrics: {
    registeredUsers: number;
    configuredTrains: number;
    configuredStations: number;
    activeJourneys: number;
    totalBookings: number;
    pendingNotifications: number;
    openSupportTickets: number;
    systemHealth: string;
  };
  integrations: Array<{ id: string; code: string; name: string; category: string; status: string; mode: string; requiredEnvVars: string }>;
  recentAudits: Array<{ id: string; action: string; entityType: string; summary: string; createdAt: string; adminUser: { fullName: string } }>;
  recentBookings: Array<{ id: string; bookingReference: string; status: string; paymentStatus: string; providerMode: string; totalFare: number; train: { trainNumber: string }; user: { email: string } }>;
}

export default function AdminDashboardPage() {
  const { user, loading } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [trains, setTrains] = useState<Array<{ id: string; trainNumber: string; name: string; category: string; isActive: boolean; sourceStation: { code: string }; destinationStation: { code: string } }>>([]);
  const [stations, setStations] = useState<Array<{ id: string; code: string; name: string; city: string; state: string; totalPlatforms: number; isActive: boolean }>>([]);
  const [usersList, setUsersList] = useState<Array<{ id: string; email: string; fullName: string; status: string; userRoles: Array<{ role: { name: string } }> }>>([]);
  const [tickets, setTickets] = useState<Array<{ id: string; ticketRef: string; email: string; subject: string; status: string }>>([]);
  const [foodPartners, setFoodPartners] = useState<Array<{ id: string; name: string; isActive: boolean; station: { code: string } }>>([]);

  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  // Form states
  const [newTrainNum, setNewTrainNum] = useState('');
  const [newTrainName, setNewTrainName] = useState('');
  const [newTrainSrc, setNewTrainSrc] = useState('NDLS');
  const [newTrainDest, setNewTrainDest] = useState('BPL');

  const [newStCode, setNewStCode] = useState('');
  const [newStName, setNewStName] = useState('');
  const [newStCity, setNewStCity] = useState('');
  const [newStState, setNewStState] = useState('');

  const [pfTrain, setPfTrain] = useState('12302');
  const [pfStation, setPfStation] = useState('NDLS');
  const [pfNumber, setPfNumber] = useState('4');
  const [pfReason, setPfReason] = useState('Operational platform reassignment');

  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifType, setNotifType] = useState<'ANNOUNCEMENT' | 'DELAY_ALERT' | 'CANCELLATION'>('ANNOUNCEMENT');

  const [routeTrainId, setRouteTrainId] = useState('');
  const [routeStationCode, setRouteStationCode] = useState('CNB');
  const [routeSeq, setRouteSeq] = useState('2');
  const [routeArr, setRouteArr] = useState('10:00');
  const [routeDep, setRouteDep] = useState('10:05');

  const [coachTrainId, setCoachTrainId] = useState('');
  const [coachCsv, setCoachCsv] = useState('ENG:ENGINE,B1:3AC,B2:3AC,A1:2AC,H1:1AC');

  const isAdmin = user?.roles?.some((r) => r === 'ADMIN' || r === 'SUPER_ADMIN');

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [ov, tr, st, us, tk, fp] = await Promise.all([
        apiFetch<AdminOverview>('/admin/dashboard'),
        apiFetch<typeof trains>('/admin/trains'),
        apiFetch<typeof stations>('/admin/stations'),
        apiFetch<typeof usersList>('/admin/users'),
        apiFetch<typeof tickets>('/admin/support-tickets'),
        apiFetch<typeof foodPartners>('/admin/food-partners'),
      ]);
      setOverview(ov);
      setTrains(tr);
      setStations(st);
      setUsersList(us);
      setTickets(tk);
      setFoodPartners(fp);
      if (tr[0] && !routeTrainId) {
        setRouteTrainId(tr[0].id);
        setCoachTrainId(tr[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console');
    }
  }, [isAdmin, routeTrainId]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  if (loading) return <div className="mx-auto max-w-7xl px-4 py-12">Checking administrative permissions...</div>;

  if (!user || !isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14">
        <div className="rs-card p-8 text-center space-y-4 border-red-200">
          <ShieldAlert className="mx-auto h-10 w-10 text-red-600" />
          <h1 className="text-2xl font-bold text-[#0F2942]">Administrative Access Restricted</h1>
          <p className="text-sm text-slate-600">
            This portal requires an authorized ADMIN or SUPER_ADMIN account. Passenger accounts cannot view or modify administrative records.
          </p>
          <Link href="/login" className="rs-btn-primary">Sign In with Admin Account</Link>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview & Analytics', icon: BarChart3 },
    { id: 'trains', label: 'Train Management', icon: Train },
    { id: 'stations', label: 'Station Management', icon: Building2 },
    { id: 'platforms', label: 'Platform Management', icon: Layers },
    { id: 'routes', label: 'Route & Schedules', icon: Route },
    { id: 'coaches', label: 'Coach Formations', icon: Compass },
    { id: 'bookings', label: 'Booking Integration', icon: Activity },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'users', label: 'Users & Support', icon: Users },
    { id: 'food', label: 'Food Partners', icon: Utensils },
    { id: 'integrations', label: 'API Integrations', icon: Plug },
    { id: 'logs', label: 'System & Audit Logs', icon: FileText },
    { id: 'security', label: 'Security Settings', icon: Lock },
  ];

  const notify = (t: string) => {
    setMsg(t);
    setError('');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-[#1B7A43]">
            <ShieldCheck className="h-3.5 w-3.5" /> RBAC Authorized Admin Console
          </span>
          <h1 className="mt-1 text-2xl font-bold text-[#0F2942]">Track Tech Administrative Control Panel</h1>
        </div>
        <span className="text-xs font-semibold text-slate-500">Logged in as: {user.email}</span>
      </div>

      {msg && <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">{msg}</div>}
      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-12">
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

        <div className="lg:col-span-9 space-y-6">
          {tab === 'overview' && overview && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'Registered Users', val: overview.metrics.registeredUsers },
                  { label: 'Configured Trains', val: overview.metrics.configuredTrains },
                  { label: 'Configured Stations', val: overview.metrics.configuredStations },
                  { label: 'Active Journeys', val: overview.metrics.activeJourneys },
                  { label: 'Total Bookings', val: overview.metrics.totalBookings },
                  { label: 'Pending Reminders', val: overview.metrics.pendingNotifications },
                  { label: 'Open Support Tickets', val: overview.metrics.openSupportTickets },
                  { label: 'System Health', val: overview.metrics.systemHealth },
                ].map((m) => (
                  <div key={m.label} className="rs-card p-4">
                    <span className="text-xs font-semibold uppercase text-slate-500">{m.label}</span>
                    <p className="mt-1 text-2xl font-extrabold text-[#0F2942]">{m.val}</p>
                  </div>
                ))}
              </div>

              <div className="rs-card p-5 space-y-3">
                <h2 className="font-bold text-[#0F2942]">Recent Administrative Audit Activity</h2>
                {overview.recentAudits.slice(0, 6).map((a) => (
                  <div key={a.id} className="rounded-lg bg-[#F4F7FA] p-3 text-xs flex justify-between gap-2">
                    <div>
                      <span className="font-bold text-[#0F2942]">{a.action}</span> — {a.summary}
                    </div>
                    <span className="text-slate-500 whitespace-nowrap">{a.adminUser.fullName}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'trains' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await apiFetch('/admin/trains', {
                      method: 'POST',
                      body: JSON.stringify({
                        trainNumber: newTrainNum,
                        name: newTrainName,
                        category: 'SUPERFAST',
                        sourceStationCode: newTrainSrc,
                        destinationStationCode: newTrainDest,
                        totalDistanceKm: 700,
                        durationMinutes: 540,
                        availableClasses: '2A,3A,SL',
                        departureTime: '08:00',
                        arrivalTime: '17:00',
                      }),
                    });
                    setNewTrainNum('');
                    setNewTrainName('');
                    notify('Train record created and audited.');
                    loadAdminData();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed to create train');
                  }
                }}
                className="rs-card p-5 grid gap-3 sm:grid-cols-5 items-end"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Train No.</label>
                  <input type="text" value={newTrainNum} onChange={(e) => setNewTrainNum(e.target.value)} placeholder="22436" className="rs-input" required />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Train Name</label>
                  <input type="text" value={newTrainName} onChange={(e) => setNewTrainName(e.target.value)} placeholder="Vande Bharat Express" className="rs-input" required />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">From → To</label>
                  <div className="flex gap-1">
                    <input type="text" value={newTrainSrc} onChange={(e) => setNewTrainSrc(e.target.value.toUpperCase())} className="rs-input" required />
                    <input type="text" value={newTrainDest} onChange={(e) => setNewTrainDest(e.target.value.toUpperCase())} className="rs-input" required />
                  </div>
                </div>
                <button type="submit" className="rs-btn-primary">Add Train</button>
              </form>

              <div className="rs-card p-5 space-y-2">
                <h2 className="font-bold text-[#0F2942]">Configured Trains ({trains.length})</h2>
                {trains.map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm">
                    <div>
                      <span className="font-bold text-[#0F2942]">{t.trainNumber} — {t.name}</span>
                      <span className="ml-2 text-xs text-slate-500">({t.sourceStation.code} → {t.destinationStation.code}) · {t.category}</span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/admin/trains/${t.id}`, { method: 'PUT', body: JSON.stringify({ isActive: !t.isActive }) });
                        loadAdminData();
                      }}
                      className={`rounded px-2.5 py-1 text-xs font-bold ${t.isActive ? 'bg-emerald-100 text-[#1B7A43]' : 'bg-slate-200 text-slate-700'}`}
                    >
                      {t.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'stations' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch('/admin/stations', {
                    method: 'POST',
                    body: JSON.stringify({
                      code: newStCode,
                      name: newStName,
                      city: newStCity,
                      state: newStState,
                      latitude: 26.8467,
                      longitude: 80.9462,
                      totalPlatforms: 8,
                    }),
                  });
                  setNewStCode('');
                  setNewStName('');
                  notify('Station added and audited.');
                  loadAdminData();
                }}
                className="rs-card p-5 grid gap-3 sm:grid-cols-5 items-end"
              >
                <input type="text" value={newStCode} onChange={(e) => setNewStCode(e.target.value.toUpperCase())} placeholder="Code (LKO)" className="rs-input" required />
                <input type="text" value={newStName} onChange={(e) => setNewStName(e.target.value)} placeholder="Station Name" className="rs-input" required />
                <input type="text" value={newStCity} onChange={(e) => setNewStCity(e.target.value)} placeholder="City" className="rs-input" required />
                <input type="text" value={newStState} onChange={(e) => setNewStState(e.target.value)} placeholder="State" className="rs-input" required />
                <button type="submit" className="rs-btn-primary">Add Station</button>
              </form>

              <div className="rs-card p-5 space-y-2">
                <h2 className="font-bold text-[#0F2942]">Stations ({stations.length})</h2>
                {stations.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm">
                    <span><strong>{s.code}</strong> — {s.name} ({s.city}, {s.state}) · {s.totalPlatforms} Platforms</span>
                    <span className="text-xs font-semibold text-[#1B7A43]">{s.isActive ? 'Active' : 'Inactive'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'platforms' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await apiFetch<{ updatedJourneys: number }>('/admin/platform-changes', {
                  method: 'POST',
                  body: JSON.stringify({ trainNumber: pfTrain, stationCode: pfStation, newPlatform: pfNumber, reason: pfReason }),
                });
                notify(`Published Platform ${pfNumber} for ${pfTrain} at ${pfStation}. Notified ${res.updatedJourneys} passenger journey(s).`);
                loadAdminData();
              }}
              className="rs-card p-6 space-y-4"
            >
              <h2 className="font-bold text-[#0F2942]">Publish Operational Platform Change & Alert Passengers</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <input type="text" value={pfTrain} onChange={(e) => setPfTrain(e.target.value)} placeholder="Train No." className="rs-input" required />
                <input type="text" value={pfStation} onChange={(e) => setPfStation(e.target.value.toUpperCase())} placeholder="Station Code" className="rs-input" required />
                <input type="text" value={pfNumber} onChange={(e) => setPfNumber(e.target.value)} placeholder="New Platform" className="rs-input" required />
              </div>
              <input type="text" value={pfReason} onChange={(e) => setPfReason(e.target.value)} placeholder="Operational reason" className="rs-input" />
              <button type="submit" className="rs-btn-accent">Publish Platform Change & Push Alerts</button>
            </form>
          )}

          {tab === 'routes' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch(`/admin/trains/${routeTrainId}/routes`, {
                  method: 'POST',
                  body: JSON.stringify({
                    stationCode: routeStationCode,
                    stopSequence: Number(routeSeq),
                    arrivalTime: routeArr,
                    departureTime: routeDep,
                    distanceFromSrcKm: 440,
                  }),
                });
                notify('Route stop & schedule updated.');
                loadAdminData();
              }}
              className="rs-card p-6 space-y-4"
            >
              <h2 className="font-bold text-[#0F2942]">Route & Schedule Management</h2>
              <div className="grid gap-3 sm:grid-cols-5">
                <select value={routeTrainId} onChange={(e) => setRouteTrainId(e.target.value)} className="rs-input sm:col-span-2">
                  {trains.map((t) => (
                    <option key={t.id} value={t.id}>{t.trainNumber} — {t.name}</option>
                  ))}
                </select>
                <input type="text" value={routeStationCode} onChange={(e) => setRouteStationCode(e.target.value.toUpperCase())} placeholder="Station" className="rs-input" required />
                <input type="number" value={routeSeq} onChange={(e) => setRouteSeq(e.target.value)} placeholder="Seq" className="rs-input" required />
                <div className="flex gap-1">
                  <input type="text" value={routeArr} onChange={(e) => setRouteArr(e.target.value)} placeholder="Arr" className="rs-input" />
                  <input type="text" value={routeDep} onChange={(e) => setRouteDep(e.target.value)} placeholder="Dep" className="rs-input" />
                </div>
              </div>
              <button type="submit" className="rs-btn-primary">Update Stop & Schedule</button>
            </form>
          )}

          {tab === 'coaches' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const coaches = coachCsv.split(',').map((pair) => {
                  const [coachNumber, category] = pair.split(':').map((s) => s.trim());
                  return { coachNumber, category: category || '3AC' };
                });
                await apiFetch(`/admin/trains/${coachTrainId}/coach-formation`, {
                  method: 'PUT',
                  body: JSON.stringify({ rakeDirection: 'FORWARD', coaches }),
                });
                notify('Verified coach formation updated.');
                loadAdminData();
              }}
              className="rs-card p-6 space-y-4"
            >
              <h2 className="font-bold text-[#0F2942]">Coach Formation Management</h2>
              <select value={coachTrainId} onChange={(e) => setCoachTrainId(e.target.value)} className="rs-input">
                {trains.map((t) => (
                  <option key={t.id} value={t.id}>{t.trainNumber} — {t.name}</option>
                ))}
              </select>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Coach Sequence (COACH:CATEGORY, comma-separated)</label>
                <input type="text" value={coachCsv} onChange={(e) => setCoachCsv(e.target.value)} className="rs-input" required />
              </div>
              <button type="submit" className="rs-btn-primary">Save Verified Coach Formation</button>
            </form>
          )}

          {tab === 'bookings' && overview && (
            <div className="rs-card p-5 space-y-3">
              <h2 className="font-bold text-[#0F2942]">Booking Integration Monitoring (Read-Only Integrity)</h2>
              <p className="text-xs text-slate-600">Confirmed passenger bookings cannot be silently altered by administrators.</p>
              {overview.recentBookings.map((b) => (
                <div key={b.id} className="rounded-lg border border-slate-200 p-3 text-sm flex justify-between">
                  <div>
                    <span className="font-bold text-[#0F2942]">{b.bookingReference}</span> — Train {b.train.trainNumber} ({b.user.email})
                  </div>
                  <span className="text-xs font-bold text-[#1B7A43]">{b.status} · {b.paymentStatus} · {b.providerMode}</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'notifications' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/admin/notifications', {
                  method: 'POST',
                  body: JSON.stringify({ title: notifTitle, message: notifBody, type: notifType }),
                });
                setNotifTitle('');
                setNotifBody('');
                notify('Operational broadcast notification published.');
                loadAdminData();
              }}
              className="rs-card p-6 space-y-4"
            >
              <h2 className="font-bold text-[#0F2942]">Publish Operational Announcement / Delay Alert</h2>
              <select value={notifType} onChange={(e) => setNotifType(e.target.value as typeof notifType)} className="rs-input">
                <option value="ANNOUNCEMENT">General Operational Announcement</option>
                <option value="DELAY_ALERT">Verified Delay Alert</option>
                <option value="CANCELLATION">Cancellation Notice</option>
              </select>
              <input type="text" value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} placeholder="Notification Title" className="rs-input" required />
              <textarea rows={3} value={notifBody} onChange={(e) => setNotifBody(e.target.value)} placeholder="Message to passengers..." className="rs-input" required />
              <button type="submit" className="rs-btn-primary">Broadcast Notification</button>
            </form>
          )}

          {tab === 'users' && (
            <div className="space-y-5">
              <div className="rs-card p-5 space-y-2">
                <h2 className="font-bold text-[#0F2942]">User Accounts ({usersList.length})</h2>
                {usersList.map((u) => (
                  <div key={u.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm">
                    <div>
                      <span className="font-bold text-[#0F2942]">{u.fullName}</span> ({u.email})
                      <span className="ml-2 text-xs text-slate-500">{u.userRoles.map((r) => r.role.name).join(', ')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const nextStatus = u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
                        await apiFetch(`/admin/users/${u.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) });
                        loadAdminData();
                      }}
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold"
                    >
                      {u.status}
                    </button>
                  </div>
                ))}
              </div>

              <div className="rs-card p-5 space-y-2">
                <h2 className="font-bold text-[#0F2942]">Support Tickets ({tickets.length})</h2>
                {tickets.map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm">
                    <span><strong>{t.ticketRef}</strong> — {t.subject} ({t.email})</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/admin/support-tickets/${t.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: 'RESOLVED', adminReply: 'Reviewed and resolved by Track Tech Admin.' }),
                        });
                        loadAdminData();
                      }}
                      className="rounded bg-[#1B7A43] px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      {t.status}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'food' && (
            <div className="rs-card p-5 space-y-3">
              <h2 className="font-bold text-[#0F2942]">Food Partner Management</h2>
              {foodPartners.map((fp) => (
                <div key={fp.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm">
                  <span><strong>{fp.name}</strong> ({fp.station.code})</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/admin/food-partners/${fp.id}`, { method: 'PATCH', body: JSON.stringify({ isActive: !fp.isActive }) });
                      loadAdminData();
                    }}
                    className={`rounded px-2.5 py-1 text-xs font-bold ${fp.isActive ? 'bg-emerald-100 text-[#1B7A43]' : 'bg-slate-200 text-slate-700'}`}
                  >
                    {fp.isActive ? 'Active' : 'Disabled'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === 'integrations' && overview && (
            <div className="rs-card p-5 space-y-3">
              <h2 className="font-bold text-[#0F2942]">External Railway & Partner API Integrations</h2>
              {overview.integrations.map((i) => (
                <div key={i.id} className="rounded-lg border border-slate-200 p-3.5 text-sm flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#0F2942]">{i.name} ({i.code})</p>
                    <p className="text-xs text-slate-500">Required Env: {i.requiredEnvVars}</p>
                  </div>
                  <div className="flex gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold">{i.mode}</span>
                    <span className={`rounded px-2 py-0.5 text-xs font-bold ${i.status === 'CONNECTED' ? 'bg-emerald-100 text-[#1B7A43]' : 'bg-amber-100 text-amber-800'}`}>
                      {i.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'logs' && overview && (
            <div className="rs-card p-5 space-y-3">
              <h2 className="font-bold text-[#0F2942]">Administrative Audit Trail</h2>
              {overview.recentAudits.map((a) => (
                <div key={a.id} className="rounded-lg border border-slate-200 p-3 text-xs flex justify-between">
                  <div>
                    <span className="font-bold text-[#0F2942]">{a.action}</span> [{a.entityType}] — {a.summary}
                  </div>
                  <span className="text-slate-500">{new Date(a.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'security' && (
            <div className="rs-card p-6 space-y-3 text-sm text-slate-700">
              <h2 className="font-bold text-[#0F2942]">Platform Security & RBAC Policies</h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Strict Role-Based Access Control (`PASSENGER`, `ADMIN`, `SUPER_ADMIN`, `SUPPORT`) enforced on all backend routes.</li>
                <li>All admin write actions record immutable entries in `AdminAuditLog`.</li>
                <li>JWT + HttpOnly Cookie sessions with Helmet security headers, CORS restrictions, and API rate limiting active.</li>
                <li>Environment-isolated credentials (`IRCTC_API_KEY`, `NTES_LIVE_API_KEY`, `PNR_API_KEY`) never exposed to client bundles.</li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
