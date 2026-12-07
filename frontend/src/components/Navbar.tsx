'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Train, Menu, X, User, ShieldCheck, LogOut, LayoutDashboard } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = user?.roles?.some((r) => r === 'ADMIN' || r === 'SUPER_ADMIN');

  const navLinks = [
    { href: '/', label: 'Home' },
    { href: '/trains', label: 'Search Trains' },
    { href: '/live-tracking', label: 'Live Tracking' },
    { href: '/pnr', label: 'PNR Status' },
    { href: '/coach-position', label: 'Coach Navigation' },
    { href: '/station-navigation', label: 'Station Nav' },
    { href: user ? '/dashboard?tab=bookings' : '/book', label: 'My Bookings' },
    { href: '/help', label: 'Help Centre' },
  ];

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    router.push('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 group" aria-label="Track Tech Home">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F2942] text-white shadow-sm group-hover:bg-[#173C5E] transition">
            <Train className="h-5 w-5 text-[#F97316]" />
          </div>
          <div>
            <span className="block text-lg font-bold tracking-tight text-[#0F2942]">Track Tech</span>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-500">
              Smart Rail Companion
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
          {navLinks.map((link) => {
            const active = pathname === link.href.split('?')[0];
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-[#EEF4FA] text-[#0F2942] font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F2942]'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Auth Actions */}
        <div className="hidden lg:flex items-center gap-2.5">
          {user ? (
            <>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-[#0F2942] hover:bg-slate-50 transition"
              >
                <LayoutDashboard className="h-4 w-4 text-[#1B7A43]" />
                <span>{user.fullName.split(' ')[0]}</span>
              </Link>
              {isAdmin && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B7A43] px-3 py-2 text-sm font-semibold text-white hover:bg-[#145D33] transition"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Admin</span>
                </Link>
              )}
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 transition"
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3.5 py-2 text-sm font-semibold text-[#0F2942] hover:bg-slate-100 transition"
              >
                Login
              </Link>
              <Link href="/register" className="rs-btn-primary">
                <User className="h-4 w-4" />
                <span>Register</span>
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="inline-flex lg:hidden items-center justify-center rounded-lg p-2 text-slate-700 hover:bg-slate-100"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
          <div className="flex flex-col space-y-1.5">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-base font-medium text-slate-700 hover:bg-slate-100 hover:text-[#0F2942]"
              >
                {link.label}
              </Link>
            ))}
            <div className="my-2 border-t border-slate-200 pt-3 flex flex-col gap-2">
              {user ? (
                <>
                  <Link
                    href="/dashboard"
                    onClick={() => setMobileOpen(false)}
                    className="rs-btn-primary w-full justify-center"
                  >
                    Passenger Dashboard ({user.fullName})
                  </Link>
                  {isAdmin && (
                    <Link
                      href="/admin"
                      onClick={() => setMobileOpen(false)}
                      className="rs-btn-green w-full justify-center"
                    >
                      Admin Control Panel
                    </Link>
                  )}
                  <button
                    onClick={handleLogout}
                    className="w-full rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg border border-slate-300 px-4 py-2.5 text-center text-sm font-semibold text-[#0F2942]"
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileOpen(false)}
                    className="rs-btn-primary text-center"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
