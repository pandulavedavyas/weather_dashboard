'use client';

import React from 'react';
import {
  CheckCircle2,
  Clock,
  Cpu,
  WifiOff,
} from 'lucide-react';
import {
  formatAbsoluteTimestamp,
  formatAgeDuration,
  type Device,
  type SensorHealthSummary,
} from '@/services/weather-service';

export function SensorHealthSummaryCard({
  devices,
  summaries,
  referenceNowMs,
  timezone,
  isDemo,
}: {
  devices: Device[];
  summaries: SensorHealthSummary[];
  referenceNowMs: number;
  timezone: string;
  isDemo: boolean;
}) {
  const onlineDevices = devices.filter((d) => d.status === 'online').length;
  const offlineDevices = devices.filter((d) => d.status === 'offline').length;

  const onlineSensors = summaries.filter(
    (s) => s.freshness === 'fresh',
  ).length;
  const staleSensors = summaries.filter(
    (s) => s.freshness === 'stale',
  ).length;
  const offlineSensors = summaries.filter(
    (s) => s.freshness === 'offline' || s.freshness === 'no_data',
  ).length;

  // Most recent communication timestamp across installed sensors or devices
  const latestCommMs = summaries.reduce<number | null>((best, s) => {
    const ms = s.lastCommunicationAt ? Date.parse(s.lastCommunicationAt) : NaN;
    if (!Number.isFinite(ms)) return best;
    return best === null || ms > best ? ms : best;
  }, null);

  const latestCommIso = latestCommMs ? new Date(latestCommMs).toISOString() : null;
  const latestAgeSec = latestCommMs
    ? Math.max(0, Math.floor((referenceNowMs - latestCommMs) / 1000))
    : null;

  return (
    <section
      aria-label="Sensor and ESP32 Health Summary"
      className="rounded-3xl border border-sky-100 bg-white p-4 shadow-[0_6px_22px_rgba(14,116,144,0.05)]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Sensor Health
          </h2>
        </div>
      </div>

      {/* ESP32 Connection Status */}
      <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-sky-100 bg-[#f6faff] px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-sky-700 border border-sky-100">
            <Cpu className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900">
              ESP32 Nodes
            </p>
            <p className="text-[11px] text-slate-500">
              {onlineDevices}/{devices.length} connected
              {offlineDevices > 0 ? ` · ${offlineDevices} offline` : ''}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
            offlineDevices > 0
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {offlineDevices > 0 ? (
            <WifiOff className="h-3 w-3" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          )}
          <span>{offlineDevices > 0 ? 'Degraded' : 'Connected'}</span>
        </span>
      </div>

      {/* Last communication & sensor count pills */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            <span>{onlineSensors} Online</span>
          </span>
          {staleSensors > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
              <Clock className="h-3 w-3" aria-hidden="true" />
              <span>{staleSensors} Stale</span>
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
              offlineSensors > 0
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            <WifiOff className="h-3 w-3" aria-hidden="true" />
            <span>{offlineSensors} Offline</span>
          </span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
        <span>
          Last comm:{' '}
          <strong className="font-medium text-slate-700">
            {formatAgeDuration(latestAgeSec)}
          </strong>
        </span>
        <span className="tabular-nums">
          {formatAbsoluteTimestamp(latestCommIso, timezone)}
        </span>
      </div>
    </section>
  );
}
