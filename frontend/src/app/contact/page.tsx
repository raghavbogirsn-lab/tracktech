'use client';

import React, { useState } from 'react';
import { CheckCircle2, Mail, PhoneCall, Send } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export default function ContactPage() {
  const { user } = useAuth();
  const [email, setEmail] = useState(user?.email || '');
  const [category, setCategory] = useState('BOOKING');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [ticketRef, setTicketRef] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ ticketRef: string }>('/support/tickets', {
        method: 'POST',
        body: JSON.stringify({ email, category, subject, description }),
      });
      setTicketRef(res.ticketRef);
      setSubject('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit support request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 grid gap-8 md:grid-cols-5">
      <div className="md:col-span-2 space-y-5">
        <h1 className="text-2xl font-bold text-[#0F2942]">Contact Track Tech Support</h1>
        <p className="text-sm text-slate-600">
          Need help with a journey reminder, coach position discrepancy, or booking integration status? Send us a support ticket directly.
        </p>

        <div className="rs-card p-5 space-y-3 text-sm">
          <div className="flex items-center gap-2.5 text-[#0F2942] font-semibold">
            <Mail className="h-4 w-4 text-[#EA580C]" /> support@tracktech.in
          </div>
          <div className="flex items-center gap-2.5 text-[#0F2942] font-semibold">
            <PhoneCall className="h-4 w-4 text-[#1B7A43]" /> Railway Helpline (Official IR): 139
          </div>
        </div>
      </div>

      <div className="md:col-span-3">
        <form onSubmit={handleSubmit} className="rs-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#0F2942]">Submit a Support Request</h2>

          {ticketRef && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-[#1B7A43]" />
              <span>Support ticket created! Reference: <strong>{ticketRef}</strong></span>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Your Email</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="rs-input" placeholder="you@example.com" />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Topic Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="rs-input">
              <option value="BOOKING">Ticket Booking & PNR</option>
              <option value="LIVE_TRACKING">Live Train Tracking</option>
              <option value="COACH_POSITION">Coach Navigation & Platform</option>
              <option value="STATION_NAV">Station Navigation</option>
              <option value="ACCOUNT">Account & Reminders</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Subject</label>
            <input type="text" required minLength={4} value={subject} onChange={(e) => setSubject(e.target.value)} className="rs-input" placeholder="Brief summary of your issue" />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Description</label>
            <textarea rows={4} required minLength={10} value={description} onChange={(e) => setDescription(e.target.value)} className="rs-input" placeholder="Include train number, station code, or booking reference if applicable..." />
          </div>

          <button type="submit" disabled={submitting} className="rs-btn-primary w-full">
            <Send className="h-4 w-4" /> {submitting ? 'Submitting...' : 'Submit Ticket'}
          </button>
        </form>
      </div>
    </div>
  );
}
