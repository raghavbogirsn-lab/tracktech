import React from 'react';

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <h1 className="text-2xl font-bold text-[#0F2942]">Privacy Policy & Passenger Location Protection</h1>
      <div className="rs-card p-6 space-y-4 text-sm text-slate-700 leading-relaxed">
        <p><strong>1. Data Minimization:</strong> Track Tech collects only the passenger details required for journey reminders, bookings, and support (such as name, email, and passenger age/gender when initiating a booking).</p>
        <p><strong>2. Explicit Location Consent:</strong> We never secretly track user GPS coordinates. Location access is requested explicitly to estimate travel time to your boarding station, and you may switch to Manual City entry or disable location permissions anytime in your dashboard.</p>
        <p><strong>3. Retention & Access Boundaries:</strong> One passenger can never access another passenger&apos;s bookings, journeys, or notification history. Location evaluation snapshots follow user-configured retention limits (default 7 days).</p>
        <p><strong>4. Payment Security:</strong> Track Tech never stores raw credit/debit card numbers or CVV data. Payment references store only gateway transaction IDs and statuses.</p>
      </div>
    </div>
  );
}
