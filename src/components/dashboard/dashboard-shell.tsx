'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CloudSun, MapPin, RadioTower } from 'lucide-react';
import {
  formatAbsoluteTimestamp,
  formatAgeDuration,
  type BackendConnectionStatus,
  type StationInfo,
} from '@/services/weather-service';
import { BackendConnectionBadge } from '@/components/ui/status-badge';

export function DashboardShell({
  connectionStatus,
  stations,
  stationId,
  onStationChange,
  lastUpdatedIso,
  referenceNowMs,
  timezone,
  children,
}: {
  connectionStatus: BackendConnectionStatus;
  stations: StationInfo[];
  stationId: string | undefined;
  onStationChange?: (stationId: string | undefined) => void;
  lastUpdatedIso?: string | null;
  referenceNowMs: number;
  timezone: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const lastUpdatedAge =
    lastUpdatedIso && Number.isFinite(Date.parse(lastUpdatedIso))
      ? formatAgeDuration(
          Math.max(0, Math.floor((referenceNowMs - Date.parse(lastUpdatedIso)) / 1000)),
        )
      : null;

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-900 text-white">
                <RadioTower className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-sm font-semibold tracking-tight text-slate-900">
                  Campus Weather Telemetry
                </h1>
                <p className="text-[11px] text-slate-500">
                  College IoT Sensor Network · ESP32 Nodes
                </p>
              </div>
            </Link>

            <nav aria-label="Primary navigation" className="flex items-center gap-1">
              <Link
                href="/"
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  pathname === '/'
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                Live Telemetry
              </Link>
              <Link
                href="/forecast"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  pathname === '/forecast'
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <CloudSun className="h-3.5 w-3.5" aria-hidden="true" />
                Forecast
              </Link>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {stations.length > 0 && onStationChange && (
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700">
                <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <select
                  aria-label="Filter by college station"
                  value={stationId ?? ''}
                  onChange={(e) =>
                    onStationChange(e.target.value ? e.target.value : undefined)
                  }
                  className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none"
                >
                  <option value="">All College Stations</option>
                  {stations.map((st) => (
                    <option key={st.stationId} value={st.stationId}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <BackendConnectionBadge status={connectionStatus} />

            {lastUpdatedIso && (
              <div
                className="text-right text-[11px] text-slate-500"
                title={`Timezone: ${timezone}`}
              >
                <div>
                  Updated{' '}
                  <span className="font-medium text-slate-700">{lastUpdatedAge}</span>
                </div>
                <div className="tabular-nums">
                  {formatAbsoluteTimestamp(lastUpdatedIso, timezone)}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
