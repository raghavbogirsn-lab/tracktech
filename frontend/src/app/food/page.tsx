'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ShoppingBag, Utensils, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface MenuItem {
  id: string;
  itemName: string;
  description: string;
  category: string;
  price: number;
  isVegetarian: boolean;
}

interface FoodPartner {
  id: string;
  name: string;
  cuisineType: string;
  rating: number;
  minOrderAmount: number;
  station: { code: string; name: string };
  menuItems: MenuItem[];
}

function FoodContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [stationCode, setStationCode] = useState(searchParams.get('station') || '');
  const [search, setSearch] = useState('');
  const [modeNotice, setModeNotice] = useState('');
  const [partners, setPartners] = useState<FoodPartner[]>([]);
  const [selectedPartner, setSelectedPartner] = useState<FoodPartner | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [trainNumber, setTrainNumber] = useState('12302');
  const [coachNumber, setCoachNumber] = useState('B2');
  const [seatNumber, setSeatNumber] = useState('31');
  const [orderStatus, setOrderStatus] = useState<{ orderReference: string; status: string; totalAmount: number } | null>(null);
  const [error, setError] = useState('');

  const loadPartners = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (stationCode.trim()) qs.set('station', stationCode.trim().toUpperCase());
      if (search.trim()) qs.set('search', search.trim());
      const res = await apiFetch<{ disclaimer: string; partners: FoodPartner[] }>(`/food/partners?${qs.toString()}`);
      setModeNotice(res.disclaimer);
      setPartners(res.partners);
      if (res.partners.length > 0 && !selectedPartner) {
        setSelectedPartner(res.partners[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load food partners');
    }
  }, [stationCode, search, selectedPartner]);

  useEffect(() => {
    loadPartners();
  }, [loadPartners]);

  const cartItems = selectedPartner
    ? selectedPartner.menuItems.filter((m) => (cart[m.id] || 0) > 0).map((m) => ({ ...m, qty: cart[m.id] }))
    : [];
  const totalAmount = cartItems.reduce((sum, item) => sum + item.price * item.qty, 0);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPartner || cartItems.length === 0) return;
    setError('');
    try {
      const res = await apiFetch<{ orderReference: string; status: string; totalAmount: number }>('/food/orders', {
        method: 'POST',
        body: JSON.stringify({
          partnerId: selectedPartner.id,
          trainNumber,
          coachNumber,
          seatNumber,
          deliveryStationCode: selectedPartner.station.code,
          items: cartItems.map((i) => ({ menuItemId: i.id, quantity: i.qty })),
        }),
      });
      setOrderStatus(res);
      setCart({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place food order');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F2942] flex items-center gap-2">
          <Utensils className="h-6 w-6 text-[#EA580C]" /> Onboard Food Ordering
        </h1>
        <p className="text-sm text-slate-600">Browse station food partners and order meals directly to your train coach and seat.</p>
      </div>

      {modeNotice && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{modeNotice}</span>
        </div>
      )}

      <div className="rs-card p-4 flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Station Code</label>
          <select value={stationCode} onChange={(e) => setStationCode(e.target.value)} className="rs-input w-48">
            <option value="">All Stations</option>
            <option value="NDLS">NDLS — New Delhi</option>
            <option value="CNB">CNB — Kanpur</option>
            <option value="BPL">BPL — Bhopal</option>
          </select>
        </div>
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Search Dish</label>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Thali, Biryani, Dosa..."
            className="rs-input"
          />
        </div>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

      {orderStatus && (
        <div className="rs-card p-5 border-2 border-[#1B7A43] bg-emerald-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-[#1B7A43]" />
            <div>
              <p className="font-bold text-[#0F2942]">Order Placed: {orderStatus.orderReference}</p>
              <p className="text-xs text-slate-600">Status: {orderStatus.status} · Total: ₹{orderStatus.totalAmount}</p>
            </div>
          </div>
          <Link href="/dashboard?tab=food" className="rs-btn-primary text-xs">
            Track Order Status
          </Link>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          {partners.map((p) => (
            <div key={p.id} className="rs-card p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="font-bold text-lg text-[#0F2942]">{p.name}</h2>
                  <p className="text-xs text-slate-500">
                    {p.station.name} ({p.station.code}) · {p.cuisineType} · Rating {p.rating}★ · Min Order ₹{p.minOrderAmount}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPartner(p);
                    setCart({});
                  }}
                  className={`text-xs font-semibold px-3 py-1.5 rounded-lg ${
                    selectedPartner?.id === p.id ? 'bg-[#0F2942] text-white' : 'border border-slate-300 text-slate-700'
                  }`}
                >
                  {selectedPartner?.id === p.id ? 'Selected' : 'Select Partner'}
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {p.menuItems.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-200 p-3 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-[#0F2942]">{item.itemName}</span>
                        <span className="font-bold text-[#1B7A43]">₹{item.price}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{item.description}</p>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-emerald-700">
                        {item.isVegetarian ? '● Pure Veg' : '● Non-Veg'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPartner(p);
                          setCart((prev) => ({ ...prev, [item.id]: (prev[item.id] || 0) + 1 }));
                        }}
                        className="rounded bg-[#EA580C] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#C2410C]"
                      >
                        + Add ({cart[item.id] || 0})
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Cart Panel */}
        <div className="rs-card p-5 h-fit sticky top-24 space-y-4">
          <h2 className="font-bold text-[#0F2942] flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-[#EA580C]" /> Your Meal Cart
          </h2>
          {cartItems.length === 0 ? (
            <p className="text-sm text-slate-500">Add items from a station partner to place an order.</p>
          ) : (
            <form onSubmit={handlePlaceOrder} className="space-y-4">
              <div className="space-y-2 border-b border-slate-200 pb-3 text-sm">
                {cartItems.map((i) => (
                  <div key={i.id} className="flex justify-between">
                    <span>
                      {i.itemName} × {i.qty}
                    </span>
                    <span className="font-semibold">₹{i.price * i.qty}</span>
                  </div>
                ))}
                <div className="flex justify-between font-bold text-[#0F2942] pt-2 border-t border-slate-100">
                  <span>Total</span>
                  <span>₹{totalAmount}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Train No.</label>
                  <input type="text" value={trainNumber} onChange={(e) => setTrainNumber(e.target.value)} className="rs-input py-1.5 text-xs" required />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Coach</label>
                  <input type="text" value={coachNumber} onChange={(e) => setCoachNumber(e.target.value)} className="rs-input py-1.5 text-xs" required />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Seat</label>
                  <input type="text" value={seatNumber} onChange={(e) => setSeatNumber(e.target.value)} className="rs-input py-1.5 text-xs" required />
                </div>
              </div>

              {user ? (
                <button type="submit" className="rs-btn-green w-full">
                  Place Demo Food Order
                </button>
              ) : (
                <Link href="/login" className="rs-btn-primary w-full text-center">
                  Sign In to Place Order
                </Link>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function FoodPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-8">Loading food partners...</div>}>
      <FoodContent />
    </Suspense>
  );
}
