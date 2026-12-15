'use client';

import React from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FlaskConical,
  HelpCircle,
  MinusCircle,
  RefreshCw,
  ShieldAlert,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  BackendConnectionStatus,
  DeviceStatus,
  FreshnessStatus,
  Quality,
} from '@/services/weather-service';

export function DemoBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-amber-800 uppercase ${className}`}
      title="Displaying deterministic fixture data, not live hardware telemetry"
    >
      <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>DEMO</span>
    </span>
  );
}

export function FreshnessBadge({
  status,
  ageLabel,
}: {
  status: FreshnessStatus;
  ageLabel?: string;
}) {
  switch (status) {
    case 'fresh':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Fresh</span>
        </span>
      );
    case 'stale':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Stale{ageLabel ? ` · ${ageLabel}` : ''}</span>
        </span>
      );
    case 'offline':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-800">
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Offline</span>
        </span>
      );
    case 'no_data':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
          <MinusCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>No data</span>
        </span>
      );
  }
}

export function QualityBadge({ quality }: { quality: Quality }) {
  switch (quality) {
    case 'valid':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
          <CheckCircle2 className="h-3 w-3 text-emerald-600" aria-hidden="true" />
          <span>Valid</span>
        </span>
      );
    case 'suspect':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          <span>Suspect</span>
        </span>
      );
    case 'invalid':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800">
          <ShieldAlert className="h-3 w-3" aria-hidden="true" />
          <span>Invalid</span>
        </span>
      );
  }
}

export function DeviceStatusBadge({ status }: { status: DeviceStatus }) {
  switch (status) {
    case 'online':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
          <Activity className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Online</span>
        </span>
      );
    case 'offline':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-800">
          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Offline</span>
        </span>
      );
    case 'unknown':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Unknown</span>
        </span>
      );
  }
}

export function BackendConnectionBadge({
  status,
}: {
  status: BackendConnectionStatus;
}) {
  switch (status) {
    case 'connected':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
          <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Backend: Connected</span>
        </span>
      );
    case 'reconnecting':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span>Backend: Reconnecting</span>
        </span>
      );
    case 'unreachable':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-medium text-rose-800">
          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Backend: Unreachable</span>
        </span>
      );
    case 'not_configured':
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Backend: Not configured</span>
        </span>
      );
    case 'demo':
      return null;
  }
}
