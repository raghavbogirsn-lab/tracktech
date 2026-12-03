'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogIn, ShieldCheck, KeyRound } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Forgot Password / OTP flow
  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [otpPreview, setOtpPreview] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetMsg, setResetMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      if (user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN')) {
        router.push('/admin');
      } else {
        router.push('/dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestOtp = async () => {
    setResetMsg('');
    try {
      const res = await apiFetch<{ devOtpPreview?: string; message: string }>('/auth/request-otp', {
        method: 'POST',
        body: JSON.stringify({ target: resetEmail, purpose: 'PASSWORD_RESET' }),
      });
      setOtpPreview(res.devOtpPreview || '');
      setResetMsg(res.message);
    } catch (err) {
      setResetMsg(err instanceof Error ? err.message : 'Failed to request OTP');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetMsg('');
    try {
      await apiFetch('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail, otp: otpInput, newPassword }),
      });
      setResetMsg('Password reset successful! You can now sign in.');
      setShowReset(false);
    } catch (err) {
      setResetMsg(err instanceof Error ? err.message : 'Password reset failed');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="rs-card p-6 sm:p-8">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-[#0F2942]">Welcome Back to Track Tech</h1>
          <p className="mt-1 text-sm text-slate-600">Sign in to access your journeys, bookings, and smart alerts.</p>
        </div>

        {error && (
          <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-semibold text-slate-700 mb-1">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="rs-input"
            />
          </div>
          <div>
            <label htmlFor="login-password" className="block text-sm font-semibold text-slate-700 mb-1">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="rs-input"
            />
          </div>

          <button type="submit" disabled={submitting} className="rs-btn-primary w-full py-2.5">
            <LogIn className="h-4 w-4" />
            <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => setShowReset(!showReset)}
            className="font-semibold text-[#EA580C] hover:underline inline-flex items-center gap-1"
          >
            <KeyRound className="h-3.5 w-3.5" /> Forgot password (OTP)?
          </button>
          <Link href="/register" className="font-semibold text-[#0F2942] hover:underline">
            Create new account →
          </Link>
        </div>

        {showReset && (
          <form onSubmit={handleResetPassword} className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
            <h2 className="text-sm font-bold text-[#0F2942]">Reset Password via OTP</h2>
            <div className="flex gap-2">
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="Registered email"
                className="rs-input text-xs"
              />
              <button type="button" onClick={handleRequestOtp} className="rs-btn-accent text-xs whitespace-nowrap">
                Send OTP
              </button>
            </div>
            {otpPreview && (
              <p className="text-xs font-semibold text-[#1B7A43]">Sandbox OTP Preview: {otpPreview}</p>
            )}
            <input
              type="text"
              required
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value)}
              placeholder="6-digit OTP"
              className="rs-input text-xs"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 8 chars)"
              className="rs-input text-xs"
            />
            {resetMsg && <p className="text-xs text-slate-700">{resetMsg}</p>}
            <button type="submit" className="rs-btn-primary w-full text-xs">
              Verify OTP & Reset Password
            </button>
          </form>
        )}

        {/* Quick Demo Credentials Box */}
        <div className="mt-6 rounded-xl border border-slate-200 bg-[#F4F7FA] p-4">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F2942] mb-2">
            <ShieldCheck className="h-4 w-4 text-[#1B7A43]" />
            <span>Demo Accounts (Seeded Local Environment)</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setEmail('passenger@tracktech.in');
                setPassword('Passenger@123');
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-[#0F2942] hover:bg-slate-50"
            >
              Fill Passenger Demo
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail('admin@tracktech.in');
                setPassword('Admin@123');
              }}
              className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-2 text-xs font-semibold text-[#1B7A43] hover:bg-emerald-100"
            >
              Fill Admin Demo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
