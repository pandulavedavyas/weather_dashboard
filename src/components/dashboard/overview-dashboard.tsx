'use client';

import React, { useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { AlertTriangle, CheckCircle2, ChevronRight } from 'lucide-react';
import { useWeatherDashboard } from '@/hooks/use-weather-dashboard';
import { DashboardSkeleton } from '@/components/ui/skeletons';
import {
  BackendNotConfiguredView,
  EmptyTelemetryView,
  ErrorTelemetryView,
} from '@/components/ui/state-views';
import { MobileHero } from '@/components/dashboard/mobile-hero';
import { EssentialMetricsGrid } from '@/components/dashboard/essential-metrics-grid';
import { RainfallSummaryCard } from '@/components/dashboard/rainfall-summary-card';
import {
  BottomNavbar,
  type DashboardSectionId,
} from '@/components/dashboard/bottom-navbar';
import { HistoricalChartPanel } from '@/components/charts/historical-chart';
import { RainfallModule } from '@/components/charts/rainfall-module';
import { WeatherEffectsLayer } from '@/components/ui/weather-effects-layer';
import { RainfallMonitoringButton } from '@/components/dashboard/rainfall-monitoring-button';

export function OverviewDashboard() {
  const [activeTab, setActiveTab] = useState<DashboardSectionId>('home');

  const {
    mode,
    isConfigured,
    timezone,
    rainfallDashboardUrl,
    referenceNowMs,
    connectionStatus,
    snapshot,
    healthSummaries,
    rainDetection,
    weatherVisual,
    weatherEffect,
    overviewHourlySeries,
    overviewDailySeries,
    historySeries,
    rainfallAnalytics,
    rainfallRangePreset,
    setRainfallRangePreset,
    rainfallCustomFromDate,
    rainfallCustomToDate,
    setRainfallCustomDateRange,
    rainfallHistorySeries,
    isRainfallHistoryLoading,
    isLoading,
    isHistoryLoading,
    error,
    historyPreset,
    setHistoryPreset,
    customFromDate,
    customToDate,
    setCustomDateRange,
    retry,
  } = useWeatherDashboard();

  const isDemo = mode === 'demo';
  const hasInstalledRainfall =
    snapshot?.sensors.some((s) => s.installed && s.type === 'rainfall') ?? false;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen w-full overflow-x-hidden bg-[#eef4fc]">
        {/* Lightweight Ambient Animated Weather Layer */}
        <WeatherEffectsLayer effect={weatherEffect} variant="ambient" />

        {/* Main Content Container (padded at bottom to clear fixed BottomNavbar) */}
        <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[430px] flex-col bg-gradient-to-b from-[#f4f8ff]/90 via-[#f8fbff]/90 to-white/95 pb-28 shadow-[0_0_40px_rgba(15,23,42,0.06)] md:max-w-none md:pb-24 md:shadow-none">
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-4 md:px-5 lg:px-6 lg:pt-6">
            <RainfallMonitoringButton url={rainfallDashboardUrl} />
            {mode === 'live' && !isConfigured ? (
              <BackendNotConfiguredView timezone={timezone} />
            ) : isLoading ? (
              <DashboardSkeleton />
            ) : error ? (
              <ErrorTelemetryView message={error} onRetry={retry} />
            ) : !snapshot || healthSummaries.length === 0 ? (
              <EmptyTelemetryView onRetry={retry} />
            ) : (
              <div className="space-y-4 lg:space-y-6">
                {connectionStatus === 'unreachable' && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/80 p-3.5 text-[11px] text-rose-900"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-semibold">
                        Backend unreachable — showing last snapshot
                      </p>
                      <p className="mt-0.5 text-rose-800">
                        ESP32 node statuses remain independent from backend API reachability.
                      </p>
                    </div>
                  </div>
                )}

                {activeTab === 'home' && (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-start lg:gap-5">
                    {/* First Box: Main Weather Dashboard (Left ~65-70% on desktop/laptop, ~58% on tablet) */}
                    <div className="min-w-0 md:col-span-7 lg:col-span-8">
                      <MobileHero
                        summaries={healthSummaries}
                        hourlySeries={overviewHourlySeries}
                        dailySeries={overviewDailySeries}
                        rainDetection={rainDetection}
                        weatherVisual={weatherVisual}
                        weatherEffect={weatherEffect}
                        timezone={timezone}
                        referenceNowMs={referenceNowMs}
                        isDemo={isDemo}
                      />
                    </div>

                    {/* Second Box: Sensor Data (Right ~30-35% beside Main Weather Box) */}
                    <div className="min-w-0 space-y-4 md:col-span-5 lg:col-span-4 lg:space-y-5">
                      <EssentialMetricsGrid
                        summaries={healthSummaries}
                        rainDetection={rainDetection}
                        timezone={timezone}
                        isDemo={isDemo}
                      />

                      {/* Mobile Rainfall Summary (< md, shown when rain detected or unavailable) */}
                      {hasInstalledRainfall && rainDetection.status !== 'no_rain' && (
                        <div className="md:hidden">
                          <RainfallSummaryCard
                            rainDetection={rainDetection}
                            analytics={rainfallAnalytics}
                            timezone={timezone}
                            isDemo={isDemo}
                            onOpenRainfallTab={() => setActiveTab('rainfall')}
                          />
                        </div>
                      )}

                      {/* Tablet & Desktop Rainfall Panel (>= md) */}
                      {hasInstalledRainfall && (
                        <div className="hidden md:block">
                          {rainDetection.status !== 'no_rain' ? (
                            <RainfallSummaryCard
                              rainDetection={rainDetection}
                              analytics={rainfallAnalytics}
                              timezone={timezone}
                              isDemo={isDemo}
                              onOpenRainfallTab={() => setActiveTab('rainfall')}
                            />
                          ) : (
                            <section
                              aria-label="Rainfall Status"
                              className="flex items-center justify-between gap-3 rounded-3xl border border-sky-100 bg-white p-4 shadow-[0_6px_22px_rgba(14,116,144,0.05)]"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                </span>
                                <div>
                                  <p className="text-xs font-semibold text-slate-900">
                                    No rain currently
                                  </p>
                                  <p className="text-[11px] text-slate-500">
                                    Historical rainfall &amp; totals available in Rainfall Analytics
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setActiveTab('rainfall')}
                                className="interactive-control inline-flex shrink-0 items-center gap-0.5 rounded-lg px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-50 hover:text-sky-900"
                              >
                                <span>History</span>
                                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </section>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeTab === 'analytics' && (
                  <HistoricalChartPanel
                    sensors={snapshot.sensors}
                    seriesList={historySeries}
                    summaries={healthSummaries}
                    preset={historyPreset}
                    onPresetChange={setHistoryPreset}
                    customFromDate={customFromDate}
                    customToDate={customToDate}
                    onCustomDateChange={setCustomDateRange}
                    isLoading={isHistoryLoading}
                    timezone={timezone}
                  />
                )}

                {activeTab === 'rainfall' && (
                  <RainfallModule
                    rainDetection={rainDetection}
                    analytics={hasInstalledRainfall ? rainfallAnalytics : null}
                    rainfallHistorySeries={rainfallHistorySeries}
                    rangePreset={rainfallRangePreset}
                    onRangePresetChange={setRainfallRangePreset}
                    customFromDate={rainfallCustomFromDate}
                    customToDate={rainfallCustomToDate}
                    onCustomDateChange={setRainfallCustomDateRange}
                    isHistoryLoading={isRainfallHistoryLoading}
                    timezone={timezone}
                    isDemo={isDemo}
                  />
                )}
              </div>
            )}
          </main>
        </div>

        {/* Fixed Horizontal Bottom Navigation */}
        <BottomNavbar activeTab={activeTab} onSelectTab={setActiveTab} />
      </div>
    </MotionConfig>
  );
}
