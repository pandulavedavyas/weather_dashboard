'use client';

import React from 'react';
import Link from 'next/link';
import { MotionConfig } from 'framer-motion';
import { ArrowLeft, CloudOff, Info } from 'lucide-react';
import { useWeatherDashboard } from '@/hooks/use-weather-dashboard';
import { BottomNavbar } from '@/components/dashboard/bottom-navbar';
import { CampusHeaderStrip } from '@/components/dashboard/campus-header-strip';

export function ForecastView() {
  const {
    mode,
    timezone,
    referenceNowMs,
    connectionStatus,
    snapshot,
    stationId,
    setStationId,
    demoScenario,
    setDemoScenario,
    retry,
  } = useWeatherDashboard();

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen w-full overflow-x-hidden bg-[#eef4fc] pb-28 md:pb-24">
        <main className="mx-auto max-w-2xl px-4 pt-4 lg:pt-6">
          <CampusHeaderStrip
            mode={mode}
            connectionStatus={connectionStatus}
            devices={snapshot?.devices ?? []}
            stations={snapshot?.stations ?? []}
            stationId={stationId}
            onStationChange={setStationId}
            lastUpdatedIso={snapshot?.fetchedAt}
            referenceNowMs={referenceNowMs}
            timezone={timezone}
            demoScenario={demoScenario}
            onDemoScenarioChange={setDemoScenario}
            onRefresh={retry}
          />

          <div className="rounded-3xl border border-sky-100 bg-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-dashed border-sky-200 bg-[#f4f8ff] text-slate-600">
              <CloudOff className="h-5 w-5" aria-hidden="true" />
            </div>

            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
              Separate Forecast Module
            </span>
            <h2 className="mt-2 text-base font-bold text-slate-900">
              Forecast not configured
            </h2>

            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Weather forecasting is isolated from measured ESP32 sensor telemetry. Historical sensor readings are never projected or presented as a forecast.
            </p>

            <div className="mt-4 rounded-2xl border border-sky-100 bg-[#f6faff] p-3.5 text-[11px] text-slate-700">
              <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                <Info className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                Requirements before enabling forecasts
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-4">
                <li>Configure a dedicated forecast API endpoint or validated model.</li>
                <li>Render forecast series visually distinct from measured telemetry.</li>
              </ul>
            </div>

            <div className="mt-5">
              <Link
                href="/"
                className="interactive-control inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-sky-200 bg-[#f4f8ff] px-4 py-2.5 text-xs font-semibold text-sky-900 hover:bg-sky-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Live Telemetry
              </Link>
            </div>
          </div>
        </main>

        <BottomNavbar activeTab="home" isForecastRoute />
      </div>
    </MotionConfig>
  );
}
