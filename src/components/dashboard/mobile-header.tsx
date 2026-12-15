'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CloudSun,
  MapPin,
  Menu,
  RadioTower,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  formatAbsoluteTimestamp,
  formatAgeDuration,
  formatHeaderDate,
  type BackendConnectionStatus,
  type DemoScenario,
  type StationInfo,
} from '@/services/weather-service';
import { BackendConnectionBadge } from '@/components/ui/status-badge';

const SCENARIO_OPTIONS: Array<{ value: DemoScenario; label: string }> = [
  { value: 'normal', label: 'Sunny / Dry Now (No Rain)' },
  { value: 'light_rain', label: 'Light Rain (1.2 mm/h)' },
  { value: 'rain_active', label: 'Moderate Rain (4.2 mm/h)' },
  { value: 'heavy_rain', label: 'Heavy Rain (11.4 mm/h)' },
  { value: 'snow', label: 'Snow (-1.4°C + Precip)' },
  { value: 'stale', label: 'Stale + Out-of-range UV' },
  { value: 'partial_offline', label: 'Partial Offline (Unavailable)' },
  { value: 'counter_reset_gaps', label: 'Rain Counter Reset + Gap' },
  { value: 'partial_sensors', label: 'Partial Sensors (3 installed)' },
  { value: 'single_sensor', label: 'Single Sensor (1 installed)' },
  { value: 'backend_unreachable', label: 'Backend Unreachable (Sensors preserved)' },
  { value: 'empty', label: 'Empty Registry' },
  { value: 'error', label: 'Error State' },
  { value: 'loading', label: 'Loading Skeletons' },
];

export function MobileHeader({
  mode,
  connectionStatus,
  stations,
  stationId,
  onStationChange,
  lastUpdatedIso,
  referenceNowMs,
  timezone,
  demoScenario,
  onDemoScenarioChange,
  onRefresh,
}: {
  mode: 'demo' | 'live';
  connectionStatus: BackendConnectionStatus;
  stations: StationInfo[];
  stationId: string | undefined;
  onStationChange?: (stationId: string | undefined) => void;
  lastUpdatedIso?: string | null;
  referenceNowMs: number;
  timezone: string;
  demoScenario: DemoScenario;
  onDemoScenarioChange: (scenario: DemoScenario) => void;
  onRefresh: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  const activeStation = stations.find((s) => s.stationId === stationId);
  const locationLabel = activeStation
    ? activeStation.name
    : stations.length > 0
      ? 'College Campus · All Stations'
      : 'College Weather Station';

  const dateLabel = formatHeaderDate(referenceNowMs, timezone);
  const lastUpdatedAge =
    lastUpdatedIso && Number.isFinite(Date.parse(lastUpdatedIso))
      ? formatAgeDuration(
          Math.max(0, Math.floor((referenceNowMs - Date.parse(lastUpdatedIso)) / 1000)),
        )
      : null;

  return (
    <>
      <header className="px-4 pt-4 pb-3 lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-sky-200/80 bg-white text-sky-700 shadow-[0_4px_14px_rgba(14,116,144,0.08)]"
              aria-label="Campus Weather Home"
            >
              <RadioTower className="h-5 w-5" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-[15px] font-bold tracking-tight text-slate-900">
                  Campus Weather
                </h1>
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600">
                <MapPin className="h-3 w-3 shrink-0 text-sky-600" aria-hidden="true" />
                <span className="truncate font-medium">{locationLabel}</span>
              </div>
              <p className="text-[11px] text-slate-500">{dateLabel}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open station menu and telemetry settings"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-sky-100 bg-white text-slate-700 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition active:scale-95 hover:bg-sky-50/50"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile Settings / Profile Sheet */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/30 backdrop-blur-[2px] sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Campus Weather Settings"
        >
          <div className="w-full max-w-[430px] rounded-t-3xl border border-sky-100 bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Station &amp; Telemetry Menu
                </h2>
                <p className="text-[11px] text-slate-500">
                  Timezone: {timezone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-100 bg-[#f6faff] p-3">
                <BackendConnectionBadge status={connectionStatus} />
                {lastUpdatedIso && (
                  <span className="text-[11px] text-slate-600 tabular-nums">
                    {lastUpdatedAge} · {formatAbsoluteTimestamp(lastUpdatedIso, timezone)}
                  </span>
                )}
              </div>

              {stations.length > 0 && onStationChange && (
                <label className="block space-y-1.5 text-xs">
                  <span className="font-medium text-slate-700">Campus Station</span>
                  <select
                    aria-label="Filter by college station"
                    value={stationId ?? ''}
                    onChange={(e) => {
                      onStationChange(e.target.value ? e.target.value : undefined);
                      setMenuOpen(false);
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-900 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="">All College Stations</option>
                    {stations.map((st) => (
                      <option key={st.stationId} value={st.stationId}>
                        {st.name} — {st.location}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onRefresh();
                    setMenuOpen(false);
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Refresh Data
                </button>

                <Link
                  href="/forecast"
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2.5 text-xs font-semibold text-sky-900 hover:bg-sky-100/70"
                >
                  <CloudSun className="h-3.5 w-3.5" aria-hidden="true" />
                  Forecast
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
