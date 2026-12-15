'use client';

import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  CheckCircle2,
  CloudRain,
  Droplet,
  RotateCcw,
} from 'lucide-react';
import {
  formatAbsoluteTimestamp,
  type HistoryBucket,
  type HistorySeries,
  type RainDetectionResult,
  type RainfallAnalytics,
  type RainfallRangePreset,
} from '@/services/weather-service';

const RAIN_RANGE_TABS: Array<{ id: RainfallRangePreset; label: string }> = [
  { id: '24h', label: '24h' },
  { id: '7d', label: '7d' },
  { id: '30d', label: '30d' },
  { id: 'monthly', label: 'Month' },
  { id: 'custom', label: 'Custom' },
];

function IncompleteBadge({ label = 'Incomplete data' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
      <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

function RainfallBucketTooltip({
  active,
  payload,
  timezone,
}: {
  active?: boolean;
  payload?: Array<{ payload: HistoryBucket }>;
  timezone: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const b = payload[0].payload;

  return (
    <div className="rounded-xl border border-sky-100 bg-white p-3 text-xs shadow-md">
      <div className="font-semibold text-slate-900">
        {formatAbsoluteTimestamp(b.bucketStart, timezone)}
      </div>
      <div className="mt-1 space-y-0.5 tabular-nums">
        <div className="text-slate-700">
          Accumulated:{' '}
          <strong className="text-slate-900">
            {b.sum !== null && b.sum !== undefined ? `${b.sum} mm` : '— (No data)'}
          </strong>
        </div>
        <div className="text-[11px] text-slate-500">
          Samples: {b.sampleCount}
          {b.incomplete ? ' · Incomplete interval' : ''}
          {b.resetDetected ? ' · Reboot reset handled' : ''}
        </div>
      </div>
    </div>
  );
}

export function RainfallModule({
  rainDetection,
  analytics,
  rainfallHistorySeries,
  rangePreset,
  onRangePresetChange,
  customFromDate,
  customToDate,
  onCustomDateChange,
  isHistoryLoading,
  timezone,
  isDemo,
}: {
  rainDetection: RainDetectionResult;
  analytics: RainfallAnalytics | null;
  rainfallHistorySeries: HistorySeries | null;
  rangePreset: RainfallRangePreset;
  onRangePresetChange: (preset: RainfallRangePreset) => void;
  customFromDate: string;
  customToDate: string;
  onCustomDateChange: (from: string, to: string) => void;
  isHistoryLoading: boolean;
  timezone: string;
  isDemo: boolean;
}) {
  if (!analytics) {
    return (
      <div className="rounded-3xl border border-sky-100 bg-white p-6 text-center text-xs text-slate-500">
        No rainfall sensors installed for this station.
      </div>
    );
  }

  return (
    <section
      aria-label="Rainfall Rate and Historical Accumulation Analytics"
      className="space-y-4"
    >
      <div className="rounded-3xl border border-sky-100 bg-white p-5 shadow-[0_6px_22px_rgba(14,116,144,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Rainfall Analytics &amp; Accumulation
            </h2>
          </div>

          {/* Intelligent Rain Detection Pill */}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
              rainDetection.status === 'rain_detected'
                ? 'border-sky-300 bg-sky-50 text-sky-900'
                : rainDetection.status === 'no_rain'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            {rainDetection.status === 'rain_detected' ? (
              <CloudRain className="h-3 w-3" aria-hidden="true" />
            ) : rainDetection.status === 'no_rain' ? (
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            )}
            <span>{rainDetection.label}</span>
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          Instantaneous rate (<code className="font-medium">mm/h</code>) and accumulated rainfall (<code className="font-medium">mm</code>) are separated. Midnight boundary: <code className="font-medium">{timezone}</code>.
        </p>

        {/* Distinct Rate vs Daily Accumulation Grid */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          {/* 1. Live Rainfall Rate (mm/h) */}
          <div className="rounded-2xl border border-sky-100 bg-[#f5f9ff] p-3.5">
            <div className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-900">
                <Droplet className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                Live Rate
              </span>
            </div>
            <p className="mt-0.5 text-[10px] text-slate-500">Instantaneous</p>
            <div className="mt-2 flex items-baseline gap-1">
              {rainDetection.status !== 'unavailable' &&
              rainDetection.rateMmPerH !== null ? (
                <>
                  <span className="tabular-nums text-2xl font-bold text-slate-900">
                    {rainDetection.rateMmPerH}
                  </span>
                  <span className="text-xs font-medium text-slate-500">mm/h</span>
                </>
              ) : (
                <div>
                  <span className="tabular-nums text-2xl font-semibold text-slate-400">
                    —
                  </span>
                  <p className="text-[10px] font-medium text-amber-800">
                    {rainDetection.reason}
                  </p>
                </div>
              )}
            </div>
            <div className="mt-2 truncate text-[10px] text-slate-500 tabular-nums">
              {formatAbsoluteTimestamp(rainDetection.measuredAt, timezone)}
            </div>
          </div>

          {/* 2. Daily Accumulation (mm since local midnight) */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5">
            <div className="flex items-center justify-between gap-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-800">
                <CloudRain className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                Daily Total
              </span>
            </div>
            <p className="mt-0.5 text-[10px] text-slate-500">Since 00:00</p>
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
              {analytics.dailyIncomplete && <IncompleteBadge />}
              {analytics.dailyResetCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                  <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
                  {analytics.dailyResetCount} reset
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Weekly Comparison & Monthly Accumulated Stats */}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-sky-100/80 bg-[#fafcff] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">
                Weekly Comparison
              </span>
              {(analytics.thisWeekIncomplete || analytics.previousWeekIncomplete) && (
                <IncompleteBadge />
              )}
            </div>
            <div className="mt-2.5 space-y-1 text-xs tabular-nums">
              <div className="flex items-baseline justify-between">
                <span className="text-slate-500">Last 7 days:</span>
                <span className="font-semibold text-slate-900">
                  {analytics.thisWeekMm !== null ? `${analytics.thisWeekMm} mm` : '—'}
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-slate-500">Previous 7 days:</span>
                <span className="font-medium text-slate-700">
                  {analytics.previousWeekMm !== null ? `${analytics.previousWeekMm} mm` : '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-sky-100/80 bg-[#fafcff] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">
                Monthly Accumulated
              </span>
              {analytics.monthlyIncomplete && <IncompleteBadge />}
            </div>
            <div className="mt-2.5 space-y-1 text-xs tabular-nums">
              <div className="flex items-baseline justify-between">
                <span className="text-slate-500">Month-to-date:</span>
                <span className="font-semibold text-slate-900">
                  {analytics.monthlyTotalMm !== null ? `${analytics.monthlyTotalMm} mm` : '—'}
                </span>
              </div>
              <div className="flex items-baseline justify-between text-[11px]">
                <span className="text-slate-500">Rainy days (&ge;0.2 mm):</span>
                <span className="font-medium text-slate-700">{analytics.monthlyRainyDays}</span>
              </div>
              <div className="flex items-baseline justify-between text-[11px]">
                <span className="text-slate-500">Max daily:</span>
                <span className="font-medium text-slate-700">
                  {analytics.monthlyMaxDailyMm !== null
                    ? `${analytics.monthlyMaxDailyMm} mm (${analytics.monthlyMaxDailyDate})`
                    : '—'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Historical Rainfall Trend (24h, 7d, 30d, Monthly, Custom) */}
      <div className="rounded-3xl border border-sky-100 bg-white p-5 shadow-[0_6px_22px_rgba(14,116,144,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Historical Rainfall Accumulation (mm)
            </h3>
            <p className="text-[11px] text-slate-500">
              Missing intervals render as gaps (never zero) · Tipping-bucket counter-reset safe
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Rainfall history range"
            className="grid w-full grid-cols-5 gap-1 rounded-2xl border border-sky-100 bg-[#f6faff] p-1 sm:w-auto"
          >
            {RAIN_RANGE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={rangePreset === tab.id}
                onClick={() => onRangePresetChange(tab.id)}
                className={`interactive-control rounded-xl px-2.5 py-1.5 text-xs font-medium ${
                  rangePreset === tab.id
                    ? 'bg-white text-sky-900 shadow-2xs'
                    : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {rangePreset === 'custom' && (
          <div className="mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-sky-100 bg-[#f6faff] p-3 text-xs">
            <label className="space-y-1 text-[11px] text-slate-600">
              <span>From (max 90d)</span>
              <input
                type="date"
                value={customFromDate}
                onChange={(e) => onCustomDateChange(e.target.value, customToDate)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900"
              />
            </label>
            <label className="space-y-1 text-[11px] text-slate-600">
              <span>To</span>
              <input
                type="date"
                value={customToDate}
                onChange={(e) => onCustomDateChange(customFromDate, e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900"
              />
            </label>
          </div>
        )}

        <div className="mt-4 h-56 w-full">
          {isHistoryLoading ? (
            <div className="h-full w-full animate-pulse rounded-2xl bg-sky-50" />
          ) : !rainfallHistorySeries || rainfallHistorySeries.buckets.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-sky-200 text-xs text-slate-500">
              No accumulated rainfall telemetry for selected range.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={rainfallHistorySeries.buckets}
                margin={{ top: 8, right: 6, left: -14, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#eef4fc" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'var(--font-plus-jakarta), sans-serif' }}
                  minTickGap={20}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'var(--font-plus-jakarta), sans-serif' }}
                  unit=" mm"
                  width={52}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<RainfallBucketTooltip timezone={timezone} />} />
                <Bar
                  dataKey="sum"
                  name="Accumulated (mm)"
                  fill="#0284c7"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </section>
  );
}
