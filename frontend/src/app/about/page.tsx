import React from 'react';
import Link from 'next/link';
import { ShieldCheck, Train, Compass, BellRing } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div className="space-y-3">
        <span className="text-xs font-bold uppercase tracking-widest text-[#EA580C]">About Track Tech</span>
        <h1 className="text-3xl font-extrabold text-[#0F2942]">Your Journey, Smarter, Safer and Simpler.</h1>
        <p className="text-base text-slate-600 leading-relaxed">
          Track Tech was designed to solve the everyday friction faced by millions of Indian Railway passengers: switching between fragmented apps for train timetables, live location checks, PNR status, coach stopping positions, indoor station navigation, and timely boarding alerts.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-3">
        <div className="rs-card p-6">
          <Train className="h-7 w-7 text-[#0F2942] mb-3" />
          <h2 className="font-bold text-[#0F2942]">Unified Journey Flow</h2>
          <p className="mt-2 text-sm text-slate-600">Search → Plan → Book → Track → Navigate → Board → Travel inside one accessible web and PWA platform.</p>
        </div>
        <div className="rs-card p-6">
          <Compass className="h-7 w-7 text-[#1B7A43] mb-3" />
          <h2 className="font-bold text-[#0F2942]">Accessibility & Elderly Care</h2>
          <p className="mt-2 text-sm text-slate-600">Step-free lift routes inside junctions and crystal-clear coach stopping sections reduce platform anxiety.</p>
        </div>
        <div className="rs-card p-6">
          <ShieldCheck className="h-7 w-7 text-[#EA580C] mb-3" />
          <h2 className="font-bold text-[#0F2942]">Honest Data Boundaries</h2>
          <p className="mt-2 text-sm text-slate-600">We clearly separate official railway data, Track Tech delay predictions, and demo-mode integrations.</p>
        </div>
      </div>

      <div className="rs-card p-6 bg-[#F4F7FA] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BellRing className="h-6 w-6 text-[#EA580C]" />
          <p className="text-sm font-semibold text-[#0F2942]">Ready to plan your next railway journey?</p>
        </div>
        <Link href="/trains" className="rs-btn-primary">Explore Trains</Link>
      </div>
    </div>
  );
}
