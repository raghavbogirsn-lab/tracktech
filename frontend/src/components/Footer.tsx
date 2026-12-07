import React from 'react';
import Link from 'next/link';
import { Train, ShieldAlert } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-[#0F2942] text-slate-200">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div>
            <div className="flex items-center gap-2 text-white">
              <Train className="h-6 w-6 text-[#F97316]" />
              <span className="text-xl font-bold">Track Tech</span>
            </div>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              Your Journey, Smarter, Safer and Simpler. Search trains, track live status, locate your coach, navigate stations, and get smart boarding reminders.
            </p>
            <p className="mt-3 text-xs font-semibold tracking-wide text-[#F97316]">
              Search → Plan → Book → Track → Navigate → Board → Travel
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Journey Tools</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              <li><Link href="/trains" className="hover:text-white">Train Search</Link></li>
              <li><Link href="/live-tracking" className="hover:text-white">Live Train Tracking</Link></li>
              <li><Link href="/pnr" className="hover:text-white">PNR Status</Link></li>
              <li><Link href="/coach-position" className="hover:text-white">Coach Navigation</Link></li>
              <li><Link href="/station-navigation" className="hover:text-white">Station Navigation</Link></li>
              <li><Link href="/stations" className="hover:text-white">Station Information</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Services & Account</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              <li><Link href="/book" className="hover:text-white">Ticket Booking</Link></li>
              <li><Link href="/food" className="hover:text-white">Onboard Food Ordering</Link></li>
              <li><Link href="/dashboard" className="hover:text-white">Passenger Dashboard</Link></li>
              <li><Link href="/admin" className="hover:text-white">Admin Control Panel</Link></li>
              <li><Link href="/login" className="hover:text-white">Passenger Login</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Company & Legal</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              <li><Link href="/about" className="hover:text-white">About Track Tech</Link></li>
              <li><Link href="/help" className="hover:text-white">Help Centre</Link></li>
              <li><Link href="/faq" className="hover:text-white">Frequently Asked Questions</Link></li>
              <li><Link href="/contact" className="hover:text-white">Contact Support</Link></li>
              <li><Link href="/privacy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-white">Terms & Conditions</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 rounded-lg border border-slate-700 bg-[#0A1D30] p-4 text-xs text-slate-300 flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 shrink-0 text-[#F97316]" />
          <div>
            <span className="font-semibold text-white">Data Transparency & Authorization Notice:</span>{' '}
            Track Tech integrates with official Indian Railway data providers (NTES, CRIS, IRCTC) only when authorized partner credentials are configured. Until live credentials are supplied, simulated or sample schedules are explicitly labeled as Demo / Integration-Ready Data and must not be treated as official railway announcements.
          </div>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row items-center justify-between border-t border-slate-700/70 pt-6 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} Track Tech Mobility Platform. All rights reserved.</p>
          <p className="mt-2 sm:mt-0">Accessible Indian Railway Passenger Companion (PWA)</p>
        </div>
      </div>
    </footer>
  );
}
