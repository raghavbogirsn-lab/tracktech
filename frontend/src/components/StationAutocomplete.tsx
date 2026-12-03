'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export interface StationOption {
  id: string;
  code: string;
  name: string;
  city: string;
  state: string;
}

interface Props {
  label: string;
  value: string;
  onChange: (code: string) => void;
  placeholder?: string;
  id?: string;
}

export function StationAutocomplete({ label, value, onChange, placeholder = 'Code or city (e.g. NDLS)', id }: Props) {
  const [query, setQuery] = useState(value);
  const [suggestions, setSuggestions] = useState<StationOption[]>([]);
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchSuggestions = async (q: string) => {
    try {
      const data = await apiFetch<StationOption[]>(`/stations/search?q=${encodeURIComponent(q)}`);
      setSuggestions(data.slice(0, 8));
    } catch {
      setSuggestions([]);
    }
  };

  return (
    <div ref={wrapperRef} className="relative">
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
        {label}
      </label>
      <div className="relative">
        <MapPin className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
        <input
          id={id}
          type="text"
          value={query}
          onFocus={() => {
            setOpen(true);
            fetchSuggestions(query);
          }}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            onChange(val.toUpperCase());
            setOpen(true);
            fetchSuggestions(val);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="rs-input pl-9"
        />
      </div>

      {open && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {suggestions.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => {
                  setQuery(`${s.code} — ${s.name}`);
                  onChange(s.code);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-[#EEF4FA]"
              >
                <div>
                  <span className="font-semibold text-[#0F2942]">{s.name}</span>
                  <span className="block text-xs text-slate-500">
                    {s.city}, {s.state}
                  </span>
                </div>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-[#0F2942]">
                  {s.code}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
