import React from 'react';
import Link from 'next/link';

const ALL_FAQS = [
  {
    q: 'How do I check live train status and delay predictions?',
    a: 'Visit Live Tracking, enter your train number (e.g. 12302), and view the interactive route map and Delay Prediction Engine. When NTES_LIVE_API_KEY is not configured, simulated telemetry is clearly marked.',
  },
  {
    q: 'Why does Station Navigation show an "Approximate Layout" banner?',
    a: 'Whenever verified official indoor CAD/GIS maps for a station are not yet linked, Track Tech transparently labels the schematic layout as approximate and advises following physical platform signage.',
  },
  {
    q: 'How can I configure custom boarding reminder times?',
    a: 'Sign in to your Passenger Dashboard, open Reminder Settings, and choose intervals (such as 60, 40, 20, 15, and 5 minutes before departure) along with preferred alert channels.',
  },
  {
    q: 'Can I use Track Tech without enabling GPS location?',
    a: 'Yes. In Location Settings inside your dashboard, you can choose Manual Only mode and enter your starting city or disable location tracking completely.',
  },
  {
    q: 'How does ticket booking work without official IRCTC credentials?',
    a: 'Bookings are created in PENDING_PROVIDER state using an integration-ready IRCTC adapter. In Demo Sandbox mode, you can simulate provider confirmation or payment failure without claiming an official IRCTC ticket.',
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F2942]">Frequently Asked Questions</h1>
        <p className="text-sm text-slate-600">Clear answers about Track Tech features, privacy, and railway data integrations.</p>
      </div>

      <div className="space-y-4">
        {ALL_FAQS.map((item, idx) => (
          <div key={idx} className="rs-card p-5 space-y-2">
            <h2 className="font-bold text-[#0F2942]">{item.q}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{item.a}</p>
          </div>
        ))}
      </div>

      <div className="text-sm text-slate-600">
        Still need assistance? <Link href="/contact" className="font-semibold text-[#EA580C] hover:underline">Submit a support ticket →</Link>
      </div>
    </div>
  );
}
