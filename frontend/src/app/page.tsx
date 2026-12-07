'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  BellRing,
  Compass,
  FileSearch,
  MapPin,
  Search,
  ShieldCheck,
  Ticket,
  Train,
  Utensils,
  Clock,
  Accessibility,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { StationAutocomplete } from '@/components/StationAutocomplete';
import { useAuth } from '@/context/AuthContext';

const FAQ_ITEMS = [
  {
    q: 'Are live train locations and seat availability official Indian Railways feeds?',
    a: 'Track Tech connects to official NTES, CRIS, and IRCTC APIs whenever authorized partner credentials are configured. In local or uncredentialed environments, Track Tech runs in a clearly labeled Demo / Integration-Ready mode so simulated data is never presented as an official railway announcement.',
  },
  {
    q: 'How does the Smart Boarding Reminder work?',
    a: 'Once you add a journey or confirm a booking, Track Tech schedules server-side reminders (default 60, 40, 20, 15, and 5 minutes before departure) and, if you grant location access or enter a manual city, calculates travel time + station walking time + a 15-minute safety buffer.',
  },
  {
    q: 'Can elderly passengers or wheelchair users find step-free station routes?',
    a: 'Yes! In Station Navigation, toggle "Accessible / Lift-Only Route" to avoid staircases and route strictly via lifts, ramps, and accessible concourses.',
  },
  {
    q: 'Does Track Tech secretly track my GPS location in the background?',
    a: 'Never. Track Tech explicitly requests permission before reading your location, lets you enter your starting city manually instead, and lets you disable or purge location data anytime from your Passenger Dashboard.',
  },
];

export default function HomePage() {
  const router = useRouter();
  const { user } = useAuth();
  const [from, setFrom] = useState('NDLS');
  const [to, setTo] = useState('HWH');
  const [date, setDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [travelClass, setTravelClass] = useState('ALL');
  const [passengers, setPassengers] = useState('1');
  const [formError, setFormError] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleSwap = () => {
    setFrom(to);
    setTo(from);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!from.trim() || !to.trim()) {
      setFormError('Please select both From and To stations.');
      return;
    }
    if (from.trim().toUpperCase() === to.trim().toUpperCase()) {
      setFormError('From and To stations cannot be the same.');
      return;
    }
    const params = new URLSearchParams({
      from: from.trim().toUpperCase(),
      to: to.trim().toUpperCase(),
      date,
      travelClass,
      passengers,
    });
    router.push(`/trains?${params.toString()}`);
  };

  const quickCards = [
    { href: '/live-tracking', title: 'Live Train Tracking', desc: 'Track running status, delays & ETA predictions', icon: Train, color: 'text-[#EA580C] bg-orange-50' },
    { href: '/pnr', title: 'PNR Status', desc: 'Check 10-digit PNR & berth confirmation', icon: FileSearch, color: 'text-[#0F2942] bg-blue-50' },
    { href: '/coach-position', title: 'Coach Navigation', desc: 'Outside gate, indoor facility search & coach platform guide', icon: Compass, color: 'text-[#1B7A43] bg-emerald-50' },
    { href: '/station-navigation', title: 'Station Navigation', desc: 'Step-by-step indoor routes & lift access', icon: MapPin, color: 'text-sky-700 bg-sky-50' },
    { href: user ? '/dashboard?tab=bookings' : '/book', title: 'My Bookings', desc: 'Book tickets & manage active journeys', icon: Ticket, color: 'text-indigo-700 bg-indigo-50' },
    { href: '/food', title: 'Food Ordering', desc: 'Order station meals delivered to your seat', icon: Utensils, color: 'text-amber-700 bg-amber-50' },
  ];

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0F2942] via-[#133658] to-[#0A1D30] text-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6 space-y-5">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold tracking-wide text-[#F97316] border border-white/15">
                <ShieldCheck className="h-4 w-4" />
                Indian Railway Journey Companion
              </span>
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl leading-tight">
                Your Journey, Smarter with <span className="text-[#F97316]">Track Tech.</span>
              </h1>
              <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl">
                Everything you need for a smoother railway journey. Search trains, track live locations, find your coach, navigate stations, and receive smart boarding reminders.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link href="/live-tracking" className="rs-btn-accent">
                  <Train className="h-4 w-4" /> Track a Train Now
                </Link>
                <Link
                  href="/coach-position"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition"
                >
                  Coach Navigation
                </Link>
              </div>
            </div>

            {/* Search Interface Card */}
            <div className="lg:col-span-6">
              <form onSubmit={handleSearch} className="rounded-2xl bg-white p-6 text-slate-900 shadow-2xl border border-slate-100">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-[#0F2942]">Search Trains</h2>
                  <span className="text-xs font-semibold text-[#1B7A43] bg-emerald-50 px-2.5 py-1 rounded-full">
                    Try NDLS → HWH or NDLS → BPL
                  </span>
                </div>

                {formError && (
                  <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                    {formError}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-11 items-end">
                  <div className="sm:col-span-5">
                    <StationAutocomplete id="home-from" label="From Station" value={from} onChange={setFrom} />
                  </div>
                  <div className="sm:col-span-1 flex justify-center pb-1">
                    <button
                      type="button"
                      onClick={handleSwap}
                      aria-label="Swap stations"
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 bg-slate-50 text-[#0F2942] hover:bg-[#EEF4FA] transition"
                    >
                      <ArrowLeftRight className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="sm:col-span-5">
                    <StationAutocomplete id="home-to" label="To Station" value={to} onChange={setTo} />
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="home-date" className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
                      Journey Date
                    </label>
                    <input
                      id="home-date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="rs-input"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="home-class" className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
                      Travel Class
                    </label>
                    <select
                      id="home-class"
                      value={travelClass}
                      onChange={(e) => setTravelClass(e.target.value)}
                      className="rs-input"
                    >
                      <option value="ALL">All Classes</option>
                      <option value="1A">First AC (1A)</option>
                      <option value="2A">AC 2 Tier (2A)</option>
                      <option value="3A">AC 3 Tier (3A)</option>
                      <option value="SL">Sleeper (SL)</option>
                      <option value="CC">AC Chair Car (CC)</option>
                      <option value="EC">Exec. Chair (EC)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="home-pax" className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
                      Passengers
                    </label>
                    <select
                      id="home-pax"
                      value={passengers}
                      onChange={(e) => setPassengers(e.target.value)}
                      className="rs-input"
                    >
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? 'Passenger' : 'Passengers'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button type="submit" className="rs-btn-accent w-full mt-5 py-3 text-base">
                  <Search className="h-5 w-5" />
                  <span>Search Trains</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Access Section */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-[#0F2942]">Quick Access Tools</h2>
          <p className="text-sm text-slate-600 mt-1">Jump directly to any part of your railway journey.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quickCards.map((c) => {
            const Icon = c.icon;
            return (
              <Link
                key={c.title}
                href={c.href}
                className="rs-card p-5 flex items-start gap-4 hover:border-[#0F2942] hover:shadow-md transition"
              >
                <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${c.color}`}>
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-bold text-[#0F2942]">{c.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{c.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* How Track Tech Works */}
      <section className="bg-[#F4F7FA] py-14 border-y border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl font-bold text-[#0F2942]">How Track Tech Works</h2>
            <p className="mt-2 text-sm text-slate-600">
              Search → Plan → Book → Track → Navigate → Board → Travel in one unified companion.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-4">
            {[
              { step: '01', title: 'Search & Plan', desc: 'Compare trains, intermediate stops, fares, and running days with instant station autocomplete.' },
              { step: '02', title: 'Book & Save Journey', desc: 'Initiate authorized booking workflows and auto-activate smart server-side reminders.' },
              { step: '03', title: 'Track & Predict Delays', desc: 'Monitor live running updates, route progress, and Track Tech ETA estimations.' },
              { step: '04', title: 'Navigate & Board', desc: 'Use indoor station walking maps and coach stopping zones to board stress-free.' },
            ].map((item) => (
              <div key={item.step} className="rs-card p-6">
                <span className="text-xs font-extrabold tracking-widest text-[#EA580C]">STEP {item.step}</span>
                <h3 className="mt-2 text-lg font-bold text-[#0F2942]">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Smart Features + Upcoming Preview + Accessibility */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2 items-center">
          <div className="space-y-5">
            <h2 className="text-2xl font-bold text-[#0F2942]">Built to Prevent Missed Trains & Platform Confusion</h2>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <BellRing className="h-6 w-6 text-[#EA580C] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-[#0F2942]">Smart Location-Based Reminders</h3>
                  <p className="text-sm text-slate-600">
                    Combines train ETA, distance to station, station walking time, and safety buffer with background alerts at 60, 40, 20, 15, and 5 minutes.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Accessibility className="h-6 w-6 text-[#1B7A43] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-[#0F2942]">Elderly & Accessibility-First Design</h3>
                  <p className="text-sm text-slate-600">
                    Step-free lift routes inside major junctions, high-contrast platform numbers, and crystal-clear coach stopping zones.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="h-6 w-6 text-[#0F2942] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-[#0F2942]">Last-Minute Platform Change Alerts</h3>
                  <p className="text-sm text-slate-600">
                    Instant notifications when operational platform updates affect your upcoming boarding station.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Upcoming Journey Preview Card */}
          <div className="rs-card p-6 bg-gradient-to-br from-[#EEF4FA] to-white border-[#0F2942]/15">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1B7A43] bg-emerald-100 px-2.5 py-1 rounded-full">
                Journey Companion Preview
              </span>
              <span className="text-xs font-semibold text-slate-500">Demo Snapshot</span>
            </div>
            <h3 className="text-lg font-bold text-[#0F2942]">12302 — Howrah Rajdhani Express</h3>
            <p className="text-sm text-slate-600">New Delhi (NDLS) → Howrah Jn (HWH)</p>

            <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-white p-4 border border-slate-200 text-center">
              <div>
                <span className="text-[11px] uppercase text-slate-500 font-semibold">Platform</span>
                <p className="text-xl font-extrabold text-[#1B7A43]">PF 3</p>
              </div>
              <div>
                <span className="text-[11px] uppercase text-slate-500 font-semibold">Your Coach</span>
                <p className="text-xl font-extrabold text-[#EA580C]">B2 / 31</p>
              </div>
              <div>
                <span className="text-[11px] uppercase text-slate-500 font-semibold">Departure</span>
                <p className="text-xl font-extrabold text-[#0F2942]">16:50</p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/coach-position?train=12302&station=NDLS&coach=B2" className="rs-btn-primary text-xs">
                View Coach B2 Zone
              </Link>
              <Link href="/station-navigation?station=NDLS&from=ENTRANCE_MAIN&to=PF_3" className="rs-btn-green text-xs">
                Navigate to PF 3
              </Link>
              <Link href="/dashboard" className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0F2942] hover:bg-slate-50">
                Open Dashboard
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Preview */}
      <section className="bg-[#F4F7FA] py-14 border-t border-slate-200">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-[#0F2942]">Frequently Asked Questions</h2>
            <Link href="/faq" className="text-sm font-semibold text-[#EA580C] hover:underline">
              View All FAQs →
            </Link>
          </div>
          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx} className="rs-card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left font-semibold text-[#0F2942]"
                  >
                    <span>{item.q}</span>
                    {isOpen ? <ChevronUp className="h-5 w-5 shrink-0" /> : <ChevronDown className="h-5 w-5 shrink-0" />}
                  </button>
                  {isOpen && <div className="border-t border-slate-100 px-5 py-3 text-sm text-slate-600">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
