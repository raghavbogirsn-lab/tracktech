import React from 'react';

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <h1 className="text-2xl font-bold text-[#0F2942]">Terms & Conditions</h1>
      <div className="rs-card p-6 space-y-4 text-sm text-slate-700 leading-relaxed">
        <p><strong>1. Official Data Disclaimer:</strong> Track Tech displays official railway schedules and statuses only when connected to authorized Indian Railway APIs (NTES, CRIS, IRCTC). Uncredentialed demo/simulated data is explicitly labeled and should not be treated as official railway announcements.</p>
        <p><strong>2. Delay Predictions:</strong> Track Tech delay estimations are algorithmic approximations based on current delay and remaining route stops. Always verify departure announcements at the station.</p>
        <p><strong>3. Station Maps & Coach Positions:</strong> Approximate schematic station maps and sample coach formations are provided for orientation; passengers should follow physical platform display boards and railway staff guidance.</p>
        <p><strong>4. Authorized Booking:</strong> Ticket bookings are only confirmed upon verified confirmation from an authorized railway ticketing provider.</p>
      </div>
    </div>
  );
}
