import React from 'react';
import Link from 'next/link';
import { BellRing, Compass, MapPin, ShieldCheck, Ticket, Train } from 'lucide-react';

export default function HelpCentrePage() {
  const guides = [
    {
      title: 'Searching Trains & Checking Schedules',
      desc: 'Enter source/destination station codes or names on the Train Search page, filter by class or departure slot, and click Route & Schedule for intermediate halts.',
      href: '/trains',
      icon: Train,
    },
    {
      title: 'Understanding Live Tracking & Delay Predictions',
      desc: 'Track Tech separates Official Scheduled Times, Official Operational Updates, and Track Tech Delay Predictions so you always know the source of an ETA.',
      href: '/live-tracking',
      icon: ShieldCheck,
    },
    {
      title: 'Coach Navigation (Outside, Indoor & Coach Position)',
      desc: 'Enter your 10-digit PNR to auto-load your train and station, then navigate from outside the station to facilities inside or straight to your coach spot.',
      href: '/coach-position',
      icon: Compass,
    },
    {
      title: 'Navigating Large Railway Stations',
      desc: 'Select your start gate and destination platform, and enable "Accessible / Lift-Only Route" for step-free directions.',
      href: '/station-navigation',
      icon: MapPin,
    },
    {
      title: 'Configuring Smart Boarding Reminders',
      desc: 'Customize reminder intervals (60, 40, 20, 15, 5 min) and location privacy settings inside your Passenger Dashboard.',
      href: '/dashboard?tab=reminders',
      icon: BellRing,
    },
    {
      title: 'Ticket Booking & Demo Sandbox',
      desc: 'Initiate bookings with idempotency protection. When live IRCTC credentials are absent, test the end-to-end flow in Demo Sandbox mode.',
      href: '/book',
      icon: Ticket,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F2942]">Track Tech Help Centre</h1>
          <p className="text-sm text-slate-600">Guides for passengers, elderly travelers, and first-time railway riders.</p>
        </div>
        <Link href="/contact" className="rs-btn-accent">Contact Support</Link>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {guides.map((g) => {
          const Icon = g.icon;
          return (
            <Link key={g.title} href={g.href} className="rs-card p-6 hover:border-[#0F2942] transition space-y-3">
              <Icon className="h-6 w-6 text-[#EA580C]" />
              <h2 className="font-bold text-[#0F2942]">{g.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{g.desc}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
