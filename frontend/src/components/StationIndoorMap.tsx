'use client';

import React, { useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Accessibility, Navigation, AlertTriangle } from 'lucide-react';

export interface IndoorNode {
  id: string;
  label: string;
  type: string;
  x: number;
  y: number;
  floor: string;
  accessible: boolean;
}

export interface IndoorEdge {
  from: string;
  to: string;
  distanceMeters: number;
  accessible: boolean;
}

export interface IndoorRoute {
  totalDistanceMeters: number;
  estimatedWalkMinutes: number;
  accessibleOnly: boolean;
  steps: Array<{ nodeId: string; label: string; type: string; floor: string; x: number; y: number }>;
  instructions: string[];
}

interface Props {
  stationCode: string;
  stationName: string;
  isApproximate: boolean;
  verificationWarning: string;
  nodes: IndoorNode[];
  edges: IndoorEdge[];
  route: IndoorRoute | null;
  selectedFrom: string;
  selectedTo: string;
  onSelectNode: (nodeId: string) => void;
}

export function StationIndoorMap({
  stationCode,
  stationName,
  isApproximate,
  verificationWarning,
  nodes,
  edges,
  route,
  selectedFrom,
  selectedTo,
  onSelectNode,
}: Props) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [lastPos, setLastPos] = useState({ x: 0, y: 0 });

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const routeNodeIds = new Set(route?.steps.map((s) => s.nodeId) || []);

  const nodeColor = (n: IndoorNode) => {
    if (n.id === selectedFrom) return '#1B7A43';
    if (n.id === selectedTo) return '#EA580C';
    if (n.type === 'LIFT' || n.type === 'ESCALATOR') return '#0284C7';
    if (n.type === 'PLATFORM') return '#0F2942';
    return '#475569';
  };

  return (
    <div className="space-y-4">
      <div
        className={`rounded-lg border p-3.5 text-sm flex items-start gap-3 ${
          isApproximate
            ? 'border-amber-200 bg-amber-50 text-amber-900'
            : 'border-emerald-200 bg-emerald-50 text-emerald-900'
        }`}
      >
        <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">
            {stationName} ({stationCode}) — {isApproximate ? 'Approximate Layout' : 'Verified Map'}:{' '}
          </span>
          {verificationWarning}
        </div>
      </div>

      <div className="rs-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#1B7A43]" /> Start
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#EA580C]" /> Destination
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#0284C7]" /> Lift / Escalator
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-[#0F2942]" /> Platform
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.2).toFixed(1))))}
              className="rounded border border-slate-300 bg-white p-1.5 hover:bg-slate-100"
              aria-label="Zoom In"
            >
              <ZoomIn className="h-4 w-4 text-slate-700" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.2).toFixed(1))))}
              className="rounded border border-slate-300 bg-white p-1.5 hover:bg-slate-100"
              aria-label="Zoom Out"
            >
              <ZoomOut className="h-4 w-4 text-slate-700" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="rounded border border-slate-300 bg-white p-1.5 hover:bg-slate-100"
              aria-label="Reset View"
            >
              <RotateCcw className="h-4 w-4 text-slate-700" />
            </button>
          </div>
        </div>

        <div
          className="relative h-[320px] sm:h-[420px] w-full overflow-hidden bg-[#F4F7FA] cursor-grab active:cursor-grabbing touch-none select-none"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            setDragging(true);
            setLastPos({ x: e.clientX, y: e.clientY });
          }}
          onPointerMove={(e) => {
            if (!dragging) return;
            setPan((p) => ({ x: p.x + (e.clientX - lastPos.x), y: p.y + (e.clientY - lastPos.y) }));
            setLastPos({ x: e.clientX, y: e.clientY });
          }}
          onPointerUp={(e) => {
            e.currentTarget.releasePointerCapture?.(e.pointerId);
            setDragging(false);
          }}
          onPointerCancel={() => setDragging(false)}
          onPointerLeave={() => setDragging(false)}
        >
          <svg
            viewBox="0 0 1000 680"
            className="h-full w-full select-none"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
          >
            {/* Concourse & Platform Bands */}
            <rect x="40" y="140" width="920" height="120" rx="12" fill="#E2E8F0" opacity="0.55" />
            <text x="60" y="165" fontSize="13" fontWeight="bold" fill="#334155">
              MAIN CONCOURSE & PASSENGER FACILITIES
            </text>

            <rect x="40" y="285" width="920" height="55" rx="8" fill="#DBEAFE" opacity="0.6" />
            <text x="60" y="305" fontSize="12" fontWeight="bold" fill="#1E40AF">
              FOOT OVERBRIDGE (FOB) / LIFTS / ESCALATORS
            </text>

            {/* Platform Tracks */}
            {[395, 495, 595].map((y, idx) => (
              <g key={y}>
                <rect x="120" y={y} width="780" height="36" rx="6" fill="#0F2942" opacity="0.08" stroke="#94A3B8" />
                <text x="140" y={y + 22} fontSize="11" fontWeight="bold" fill="#0F2942">
                  RAILWAY TRACK / PLATFORM ZONE {idx + 1}
                </text>
              </g>
            ))}

            {/* All Edges */}
            {edges.map((e, i) => {
              const a = nodeById.get(e.from);
              const b = nodeById.get(e.to);
              if (!a || !b) return null;
              return (
                <line
                  key={i}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={e.accessible ? '#CBD5E1' : '#FCA5A5'}
                  strokeWidth="3"
                  strokeDasharray={e.accessible ? undefined : '4 4'}
                />
              );
            })}

            {/* Active Walking Route */}
            {route &&
              route.steps.slice(0, -1).map((step, idx) => {
                const next = route.steps[idx + 1];
                return (
                  <line
                    key={`route-${idx}`}
                    x1={step.x}
                    y1={step.y}
                    x2={next.x}
                    y2={next.y}
                    stroke="#EA580C"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                );
              })}

            {/* Nodes */}
            {nodes.map((n) => {
              const inRoute = routeNodeIds.has(n.id);
              const fill = nodeColor(n);
              return (
                <g key={n.id} onClick={() => onSelectNode(n.id)} className="cursor-pointer">
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={inRoute ? 14 : 11}
                    fill={fill}
                    stroke="#FFFFFF"
                    strokeWidth="3"
                  />
                  <rect
                    x={n.x - 62}
                    y={n.y + 15}
                    width="124"
                    height="20"
                    rx="4"
                    fill="#FFFFFF"
                    stroke="#CBD5E1"
                  />
                  <text x={n.x} y={n.y + 28} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#0F2942">
                    {n.label.slice(0, 22)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Turn-by-turn walking route */}
      {route && (
        <div className="rs-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Navigation className="h-5 w-5 text-[#EA580C]" />
              <h3 className="text-base font-bold text-[#0F2942]">Walking Directions</h3>
              {route.accessibleOnly && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
                  <Accessibility className="h-3.5 w-3.5" /> Lift / Step-Free Route
                </span>
              )}
            </div>
            <div className="flex items-center gap-4 text-sm font-bold text-[#1B7A43]">
              <span>Distance: {route.totalDistanceMeters}m</span>
              <span>Est. Time: ~{route.estimatedWalkMinutes} min</span>
            </div>
          </div>

          <ol className="space-y-2">
            {route.instructions.map((inst, i) => (
              <li key={i} className="flex items-center gap-3 text-sm text-slate-700">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0F2942] text-xs font-bold text-white">
                  {i + 1}
                </span>
                <span>{inst}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
