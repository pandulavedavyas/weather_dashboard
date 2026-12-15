'use client';

import React from 'react';
import {
  AlertTriangle,
  ChevronRight,
  CloudRain,
  Droplet,
  RotateCcw,
} from 'lucide-react';
import {
  formatAbsoluteTimestamp,
  type RainDetectionResult,
  type RainfallAnalytics,
} from '@/services/weather-service';

export function RainfallSummaryCard({
  rainDetection,
  analytics,
  timezone,
  isDemo,
  onOpenRainfallTab,
}: {
  rainDetection: RainDetectionResult;
  analytics: RainfallAnalytics | null;
  timezone: string;
  isDemo: boolean;
  onOpenRainfallTab: () => void;
}) {
  if (!analytics) return null;

  // State A: No rain currently -> hide unnecessary current-rain detail card (historical rainfall remains in Rainfall/Analytics)
  if (rainDetection.status === 'no_rain') {
    return null;
  }

  return (
    <section
      aria-label="Rainfall Summary"
      className={`rounded-3xl border bg-white p-4 shadow-[0_6px_22px_rgba(14,116,144,0.05)] ${
        rainDetection.status === 'unavailable'
          ? 'border-amber-200'
          : 'border-sky-200'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            {rainDetection.status === 'rain_detected'
              ? rainDetection.label
              : 'Rainfall Monitoring'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onOpenRainfallTab}
          className="interactive-control inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-50 hover:text-sky-900"
        >
          <span>History</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {rainDetection.status === 'unavailable' ? (
        <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="font-semibold">{rainDetection.label}</p>
              <p className="mt-0.5 text-[11px] text-amber-900">
                Reason: {rainDetection.reason}. Missing, stale, or offline measurements are never treated as zero rainfall.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-3">
          {/* Live Instantaneous Rate (mm/h) */}
          <div className="rounded-2xl border border-sky-100 bg-[#f5f9ff] p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-900">
              <Droplet className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
              <span>Current Rate</span>
            </div>
            <p className="mt-0.5 text-[10px] text-slate-500">Instantaneous</p>

            <div className="mt-2 flex items-baseline gap-1">
              <span className="tabular-nums text-2xl font-bold text-slate-900">
                {rainDetection.rateMmPerH}
              </span>
              <span className="text-xs font-medium text-slate-500">mm/h</span>
            </div>

            <p className="mt-2 truncate text-[10px] text-slate-500 tabular-nums">
              {formatAbsoluteTimestamp(rainDetection.measuredAt, timezone)}
            </p>
          </div>

          {/* Daily Accumulated Rainfall (mm) */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-800">
              <CloudRain className="h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />
              <span>Daily Total</span>
            </div>
            <p className="mt-0.5 text-[10px] text-slate-500">Since 00:00 {timezone}</p>

            <div className="mt-2 flex items-baseline gap-1">
              {analytics.dailyAccumulatedMm !== null ? (
                <>
                  <span className="tabular-nums text-2xl font-bold text-slate-900">
                    {analytics.dailyAccumulatedMm}
                  </span>
                  <span className="text-xs font-medium text-slate-500">mm</span>
                </>
              ) : (
                <div>
                  <span className="tabular-nums text-2xl font-semibold text-slate-400">
                    —
                  </span>
                  <p className="text-[10px] text-slate-500">No data</p>
                </div>
              )}
            </div>

            <div className="mt-2 flex flex-wrap gap-1">
              {analytics.dailyIncomplete && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                  <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
                  Incomplete
                </span>
              )}
              {analytics.dailyResetCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                  <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
                  Reset safe
                </span>
              )}
              {!analytics.dailyIncomplete && analytics.dailyResetCount === 0 && (
                <span className="truncate text-[10px] text-slate-500 tabular-nums">
                  {formatAbsoluteTimestamp(analytics.dailyMeasuredAt, timezone)}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
