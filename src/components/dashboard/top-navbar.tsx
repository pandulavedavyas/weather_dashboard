'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  ChevronDown,
  CloudRain,
  CloudSun,
  Cpu,
  LayoutDashboard,
  MapPin,
  Menu,
  RadioTower,
  RefreshCw,
  Sparkles,
  User,
  X,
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

export type DashboardSectionId =
  | 'home'
  | 'analytics'
  | 'rainfall'
  | 'sensors'
  | 'prediction';

const NAV_LINKS: Array<{
  id: DashboardSectionId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Overview', shortLabel: 'Overview', icon: LayoutDashboard },
  { id: 'analytics', label: 'Analytics', shortLabel: 'Analytics', icon: BarChart3 },
  { id: 'rainfall', label: 'Rainfall', shortLabel: 'Rainfall', icon: CloudRain },
  { id: 'sensors', label: 'Sensors', shortLabel: 'Sensors', icon: Cpu },
  { id: 'prediction', label: 'Rain Prediction', shortLabel: 'Prediction', icon: Sparkles },
];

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

export function TopNavbar({
  activeTab,
  onSelectTab,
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
  isForecastRoute = false,
}: {
  activeTab: DashboardSectionId;
  onSelectTab?: (tab: DashboardSectionId) => void;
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
  isForecastRoute?: boolean;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleClickOutside = (evt: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(evt.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleEsc = (evt: KeyboardEvent) => {
      if (evt.key === 'Escape') {
        setProfileMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [profileMenuOpen]);

  const activeStation = stations.find((s) => s.stationId === stationId);
  const locationLabel = activeStation
    ? activeStation.name
    : stations.length > 0
      ? 'All Stations'
      : 'College Weather';
  const dateLabel = formatHeaderDate(referenceNowMs, timezone);
  const lastUpdatedAge =
    lastUpdatedIso && Number.isFinite(Date.parse(lastUpdatedIso))
      ? formatAgeDuration(
          Math.max(0, Math.floor((referenceNowMs - Date.parse(lastUpdatedIso)) / 1000)),
        )
      : null;

  const onlineDevices = devices.filter((d) => d.status === 'online').length;

  const handleNavSelect = (id: DashboardSectionId) => {
    onSelectTab?.(id);
    setMobileMenuOpen(false);
  };

  return (
    <header className="w-full border-b border-sky-100 bg-white/90 backdrop-blur-md shadow-[0_4px_20px_rgba(15,23,42,0.04)]">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 md:px-5 lg:px-6 lg:py-3">
        {/* Left: Logo & Campus Name */}
        <Link
          href="/"
          className="interactive-control flex min-w-0 items-center gap-2.5 rounded-2xl pr-1"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-sky-200/80 bg-[#f4f8ff] text-sky-700 shadow-2xs lg:h-10 lg:w-10">
            <RadioTower className="h-4 w-4 lg:h-5 lg:w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold tracking-tight text-slate-900 lg:text-[15px]">
              Campus Weather
            </div>
            <div className="flex items-center gap-1 truncate text-[11px] font-medium text-slate-500">
              <MapPin className="h-3 w-3 shrink-0 text-sky-600 md:hidden lg:inline" aria-hidden="true" />
              <span className="truncate">{locationLabel}</span>
              <span className="hidden xl:inline text-slate-400">· {dateLabel}</span>
            </div>
          </div>
        </Link>

        {/* Center: Horizontal Navigation Links (Tablet & Desktop) */}
        <nav
          aria-label="Primary dashboard navigation"
          className="hidden md:flex items-center gap-0.5 rounded-2xl border border-sky-100 bg-[#f6faff] p-1 lg:gap-1"
        >
          {NAV_LINKS.map(({ id, label, shortLabel, icon: Icon }) => {
            const active = !isForecastRoute && activeTab === id;
            const buttonContent = (
              <>
                {active && (
                  <motion.span
                    layoutId="top-navbar-active-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-xl bg-white shadow-2xs"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`relative z-10 h-3.5 w-3.5 shrink-0 transition-colors duration-200 ${
                    active ? 'text-sky-700' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="relative z-10 hidden lg:inline">{label}</span>
                <span className="relative z-10 lg:hidden">{shortLabel}</span>
              </>
            );

            if (isForecastRoute) {
              return (
                <Link
                  key={id}
                  href="/"
                  className="interactive-control relative inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-white/70 hover:text-slate-900 lg:px-3 lg:text-xs"
                >
                  {buttonContent}
                </Link>
              );
            }

            return (
              <motion.button
                key={id}
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                onClick={() => handleNavSelect(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 lg:px-3 lg:text-xs ${
                  active
                    ? 'font-semibold text-sky-900'
                    : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                }`}
              >
                {buttonContent}
              </motion.button>
            );
          })}

          <Link
            href="/forecast"
            aria-current={isForecastRoute ? 'page' : undefined}
            className={`interactive-control relative inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium lg:px-3 lg:text-xs ${
              isForecastRoute
                ? 'bg-white font-semibold text-sky-900 shadow-2xs'
                : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
            }`}
          >
            <CloudSun
              className={`h-3.5 w-3.5 shrink-0 ${
                isForecastRoute ? 'text-sky-700' : 'text-slate-400'
              }`}
              aria-hidden="true"
            />
            <span>Forecast</span>
          </Link>
        </nav>

        {/* Right: Controls, Status Indicators, Profile Popover & Mobile Hamburger */}
        <div className="flex items-center gap-2">
          {/* Desktop Quick Station Dropdown (xl+) */}
          {stations.length > 0 && onStationChange && (
            <label className="interactive-control hidden xl:inline-flex items-center gap-1.5 rounded-xl border border-sky-100 bg-white px-2.5 py-1.5 text-xs text-slate-700 shadow-2xs hover:border-sky-200">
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

          {/* Refresh Button (Desktop, Tablet & Mobile) */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={onRefresh}
            aria-label="Refresh telemetry data"
            className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-sky-100 bg-[#f6faff] text-sky-900 transition-colors duration-200 hover:border-sky-200 hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 md:h-9 md:w-auto md:gap-1.5 md:rounded-xl md:px-3 md:text-xs md:font-semibold"
          >
            <RefreshCw className="h-4 w-4 md:h-3.5 md:w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Refresh</span>
          </motion.button>

          {/* Desktop/Tablet Profile & Status Dropdown Trigger */}
          <div ref={profileRef} className="relative hidden md:block">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              onClick={() => setProfileMenuOpen((v) => !v)}
              aria-expanded={profileMenuOpen}
              aria-label="Open telemetry status and station controls"
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-sky-100 bg-white px-2.5 text-xs font-medium text-slate-800 shadow-2xs transition-colors duration-200 hover:border-sky-200 hover:bg-[#f8fbff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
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
              <span className="hidden xl:inline text-xs font-semibold text-slate-800">
                {onlineDevices}/{devices.length} Nodes
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${
                  profileMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </motion.button>

            <AnimatePresence>
              {profileMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  role="dialog"
                  aria-label="Station and Telemetry Controls"
                  className="absolute right-0 mt-2 w-80 rounded-2xl border border-sky-100 bg-white p-4 shadow-xl"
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
                      <BackendConnectionBadge status={connectionStatus} />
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
                            setProfileMenuOpen(false);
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

          {/* Mobile Hamburger Menu Button (< md) */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-sky-100 bg-white text-slate-700 shadow-2xs transition-colors duration-200 hover:border-sky-200 hover:bg-sky-50/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </motion.button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="border-t border-sky-100 bg-white px-4 py-4 shadow-lg md:hidden"
          >
            <nav aria-label="Mobile menu navigation" className="space-y-1">
              {NAV_LINKS.map(({ id, label, icon: Icon }) => {
                const active = !isForecastRoute && activeTab === id;
                if (isForecastRoute) {
                  return (
                    <Link
                      key={id}
                      href="/"
                      onClick={() => setMobileMenuOpen(false)}
                      className="interactive-control flex min-h-[44px] items-center gap-3 rounded-2xl px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-sky-50/70"
                    >
                      <Icon className="h-4 w-4 text-slate-400" aria-hidden="true" />
                      <span>{label}</span>
                    </Link>
                  );
                }

                return (
                  <motion.button
                    key={id}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    transition={{ duration: 0.16, ease: 'easeOut' }}
                    onClick={() => handleNavSelect(id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-xs transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                      active
                        ? 'bg-sky-50 font-semibold text-sky-900'
                        : 'font-medium text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${active ? 'text-sky-700' : 'text-slate-400'}`}
                      aria-hidden="true"
                    />
                    <span>{label}</span>
                  </motion.button>
                );
              })}

              <Link
                href="/forecast"
                onClick={() => setMobileMenuOpen(false)}
                aria-current={isForecastRoute ? 'page' : undefined}
                className={`interactive-control flex min-h-[44px] items-center gap-3 rounded-2xl px-3.5 py-2.5 text-xs ${
                  isForecastRoute
                    ? 'bg-sky-50 font-semibold text-sky-900'
                    : 'font-medium text-slate-700 hover:bg-slate-50'
                }`}
              >
                <CloudSun
                  className={`h-4 w-4 ${isForecastRoute ? 'text-sky-700' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span>Forecast Module</span>
              </Link>
            </nav>

            <div className="mt-4 space-y-3 border-t border-slate-100 pt-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-100 bg-[#f6faff] p-3">
                <BackendConnectionBadge status={connectionStatus} />
                <span className="text-[11px] font-medium text-slate-600 tabular-nums">
                  {onlineDevices}/{devices.length} ESP32 online
                </span>
              </div>

              {stations.length > 0 && onStationChange && (
                <label className="block space-y-1 text-xs">
                  <span className="font-medium text-slate-700">Campus Station</span>
                  <select
                    aria-label="Filter by college station"
                    value={stationId ?? ''}
                    onChange={(e) => {
                      onStationChange(e.target.value ? e.target.value : undefined);
                      setMobileMenuOpen(false);
                    }}
                    className="interactive-control w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-900"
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
    </header>
  );
}
