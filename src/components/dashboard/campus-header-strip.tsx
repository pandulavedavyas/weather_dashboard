'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  MapPin,
  RadioTower,
  RefreshCw,
  User,
} from 'lucide-react';
import {
  formatAbsoluteTimestamp,
  formatAgeDuration,
  formatHeaderDate,
  type BackendConnectionStatus,
  type DemoScenario,
  type Device,
  type StationInfo,
} from '@/services/weather-service';
import { BackendConnectionBadge } from '@/components/ui/status-badge';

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

/**
 * Compact non-sticky campus branding & telemetry utility strip (not a navigation bar).
 * Keeps logo, location, date, station/demo controls, and refresh accessible after moving nav to bottom.
 */
export function CampusHeaderStrip({
  mode,
  connectionStatus,
  devices,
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
  devices: Device[];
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
  const [controlsOpen, setControlsOpen] = useState(false);
  const controlsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!controlsOpen) return;
    const handleOutside = (evt: MouseEvent) => {
      if (
        controlsRef.current &&
        !controlsRef.current.contains(evt.target as Node)
      ) {
        setControlsOpen(false);
      }
    };
    const handleEsc = (evt: KeyboardEvent) => {
      if (evt.key === 'Escape') setControlsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [controlsOpen]);

  const activeStation = stations.find((s) => s.stationId === stationId);
  const locationLabel = activeStation
    ? activeStation.name
    : stations.length > 0
      ? 'All College Stations'
      : 'College Weather';
  const dateLabel = formatHeaderDate(referenceNowMs, timezone);
  const lastUpdatedAge =
    lastUpdatedIso && Number.isFinite(Date.parse(lastUpdatedIso))
      ? formatAgeDuration(
          Math.max(0, Math.floor((referenceNowMs - Date.parse(lastUpdatedIso)) / 1000)),
        )
      : null;

  const onlineDevices = devices.filter((d) => d.status === 'online').length;

  return (
    <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-sky-200/80 bg-white text-sky-700 shadow-2xs">
          <RadioTower className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-base font-bold tracking-tight text-slate-900">
            Campus Weather
          </h1>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="h-3 w-3 shrink-0 text-sky-600" aria-hidden="true" />
              <span className="truncate">{locationLabel}</span>
            </span>
            <span className="text-slate-300">·</span>
            <span>{dateLabel}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {stations.length > 0 && onStationChange && (
          <label className="interactive-control hidden lg:inline-flex items-center gap-1.5 rounded-xl border border-sky-100 bg-white px-2.5 py-1.5 text-xs text-slate-700 shadow-2xs hover:border-sky-200">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
            <select
              aria-label="Filter by college station"
              value={stationId ?? ''}
              onChange={(e) =>
                onStationChange(e.target.value ? e.target.value : undefined)
              }
              className="bg-transparent text-xs font-medium text-slate-900 focus:outline-none"
            >
              <option value="">All Stations</option>
              {stations.map((st) => (
                <option key={st.stationId} value={st.stationId}>
                  {st.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          onClick={onRefresh}
          aria-label="Refresh telemetry data"
          className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-sky-100 bg-white text-sky-900 shadow-2xs transition-colors duration-200 hover:border-sky-200 hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284c7] sm:h-9 sm:w-auto sm:gap-1.5 sm:rounded-xl sm:px-3 sm:text-xs sm:font-semibold"
        >
          <RefreshCw className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Refresh</span>
        </motion.button>

        <div ref={controlsRef} className="relative">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={() => setControlsOpen((v) => !v)}
            aria-expanded={controlsOpen}
            aria-label="Open telemetry status and station controls"
            className="inline-flex h-10 items-center gap-2 rounded-2xl border border-sky-100 bg-white px-2.5 text-xs font-medium text-slate-800 shadow-2xs transition-colors duration-200 hover:border-sky-200 hover:bg-[#f8fbff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284c7] sm:h-9 sm:rounded-xl"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
              <User className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                connectionStatus === 'unreachable'
                  ? 'bg-rose-500'
                  : connectionStatus === 'demo'
                    ? 'bg-sky-500'
                    : connectionStatus === 'connected'
                      ? 'bg-emerald-500'
                      : 'bg-slate-400'
              }`}
              aria-hidden="true"
            />
            <span className="hidden md:inline text-xs font-semibold text-slate-800">
              {onlineDevices}/{devices.length} Nodes
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${
                controlsOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </motion.button>

          <AnimatePresence>
            {controlsOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                role="dialog"
                aria-label="Station and Telemetry Controls"
                className="absolute right-0 z-30 mt-2 w-72 sm:w-80 rounded-2xl border border-sky-100 bg-white p-4 shadow-xl"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      Telemetry &amp; Station Status
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      {onlineDevices}/{devices.length} ESP32 online
                    </span>
                  </div>

                  <div className="rounded-xl border border-sky-100 bg-[#f6faff] p-2.5 space-y-1.5">
                    {connectionStatus !== 'demo' && (
                      <BackendConnectionBadge status={connectionStatus} />
                    )}
                    <div className="text-[11px] text-slate-600 tabular-nums">
                      {dateLabel} · {timezone}
                      {lastUpdatedIso && (
                        <div>
                          Updated {lastUpdatedAge} (
                          {formatAbsoluteTimestamp(lastUpdatedIso, timezone)})
                        </div>
                      )}
                    </div>
                  </div>

                  {stations.length > 0 && onStationChange && (
                    <label className="block space-y-1 text-xs">
                      <span className="font-medium text-slate-700">
                        Campus Station
                      </span>
                      <select
                        aria-label="Select campus station"
                        value={stationId ?? ''}
                        onChange={(e) => {
                          onStationChange(e.target.value ? e.target.value : undefined);
                          setControlsOpen(false);
                        }}
                        className="interactive-control w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-900"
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
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
