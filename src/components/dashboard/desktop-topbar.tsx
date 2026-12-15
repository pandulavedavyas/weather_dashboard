'use client';

import React from 'react';
import { MapPin, RefreshCw } from 'lucide-react';
import {
  formatAbsoluteTimestamp,
  formatAgeDuration,
  formatHeaderDate,
  type DemoScenario,
  type StationInfo,
} from '@/services/weather-service';
import type { DashboardSectionId } from '@/components/dashboard/desktop-sidebar';

const SECTION_TITLES: Record<DashboardSectionId, string> = {
  home: 'Campus Environmental Overview',
  analytics: 'Historical Sensor Analytics',
  rainfall: 'Rainfall Monitoring & Accumulation',
  sensors: 'Sensor Health & ESP32 Nodes',
  prediction: 'Rain Prediction Module',
};

const SCENARIO_OPTIONS: Array<{ value: DemoScenario; label: string }> = [
  { value: 'normal', label: 'Sunny / Dry Now (No Rain)' },
  { value: 'light_rain', label: 'Light Rain (1.2 mm/h)' },
  { value: 'rain_active', label: 'Moderate Rain (4.2 mm/h)' },
  { value: 'heavy_rain', label: 'Heavy Rain (11.4 mm/h)' },
  { value: 'snow', label: 'Snow (-1.4°C + Precip)' },
  { value: 'stale', label: 'Stale Sensors + Invalid UV' },
  { value: 'partial_offline', label: 'Partial Offline (Unavailable)' },
  { value: 'counter_reset_gaps', label: 'Rain Counter Reset + Gap' },
  { value: 'partial_sensors', label: 'Partial Sensors (3 installed)' },
  { value: 'single_sensor', label: 'Single Sensor (1 installed)' },
  { value: 'backend_unreachable', label: 'Backend Unreachable (Sensors preserved)' },
  { value: 'empty', label: 'Empty Registry' },
  { value: 'error', label: 'Error State' },
  { value: 'loading', label: 'Loading Skeletons' },
];

export function DesktopTopbar({
  activeTab,
  mode,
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
  activeTab: DashboardSectionId;
  mode: 'demo' | 'live';
  stations: StationInfo[];
  stationId: string | undefined;
  onStationChange: (stationId: string | undefined) => void;
  lastUpdatedIso?: string | null;
  referenceNowMs: number;
  timezone: string;
  demoScenario: DemoScenario;
  onDemoScenarioChange: (scenario: DemoScenario) => void;
  onRefresh: () => void;
}) {
  const dateLabel = formatHeaderDate(referenceNowMs, timezone);
  const lastUpdatedAge =
    lastUpdatedIso && Number.isFinite(Date.parse(lastUpdatedIso))
      ? formatAgeDuration(
          Math.max(0, Math.floor((referenceNowMs - Date.parse(lastUpdatedIso)) / 1000)),
        )
      : null;

  return (
    <header className="hidden lg:flex items-center justify-between gap-4 border-b border-sky-100 bg-white/80 px-6 py-3.5 backdrop-blur">
      <div>
        <h1 className="text-base font-bold tracking-tight text-slate-900">
          {SECTION_TITLES[activeTab]}
        </h1>
        <p className="text-xs text-slate-500">
          {dateLabel} · Timezone: <span className="font-medium">{timezone}</span>
          {lastUpdatedIso && (
            <>
              {' '}
              · Updated <span className="font-medium text-slate-700">{lastUpdatedAge}</span> (
              <span className="tabular-nums">
                {formatAbsoluteTimestamp(lastUpdatedIso, timezone)}
              </span>
              )
            </>
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {stations.length > 0 && (
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-sky-100 bg-white px-3 py-1.5 text-xs text-slate-700 shadow-2xs">
            <MapPin className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
            <select
              aria-label="Filter by college station"
              value={stationId ?? ''}
              onChange={(e) =>
                onStationChange(e.target.value ? e.target.value : undefined)
              }
              className="bg-transparent text-xs font-medium text-slate-900 focus:outline-none"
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

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-[#f4f8ff] px-3 py-1.5 text-xs font-semibold text-sky-900 transition hover:bg-sky-100"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </button>
      </div>
    </header>
  );
}
