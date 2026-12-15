'use client';

import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Info } from 'lucide-react';
import {
  formatAbsoluteTimestamp,
  formatAgeDuration,
  type HistoryBucket,
  type HistoryRangePreset,
  type HistorySeries,
  type Sensor,
  type SensorHealthSummary,
  type WindRoseBin,
} from '@/services/weather-service';
import { FreshnessBadge } from '@/components/ui/status-badge';

type HistoricalMetricOption = 'temperature' | 'wind_speed' | 'humidity';

const HISTORICAL_METRIC_OPTIONS: Array<{
  type: HistoricalMetricOption;
  label: string;
  unit: string;
}> = [
  { type: 'temperature', label: 'Temperature', unit: '°C' },
  { type: 'wind_speed', label: 'Wind Speed', unit: 'km/h' },
  { type: 'humidity', label: 'Humidity', unit: '%' },
];

const PRESET_TABS: Array<{ id: HistoryRangePreset; label: string }> = [
  { id: 'hourly', label: '12h' },
  { id: 'daily', label: '24h' },
  { id: 'weekly', label: '7d' },
  { id: 'monthly', label: '30d' },
  { id: 'custom', label: 'Custom' },
];

function aggregationLabel(series: HistorySeries): string {
  switch (series.aggregationMethod) {
    case 'avg_min_max':
      return 'Mean + Min + Max (suspect/invalid excluded)';
    case 'avg_max_gust':
      return 'Mean Wind Speed + Max Gust (suspect/invalid excluded)';
    case 'circular_mean':
      return 'Circular Mean atan2(Σsin, Σcos) in degrees';
    case 'sum':
      return 'Bucket Sum (mm; counter-reset safe)';
  }
}

function CustomTooltip({
  active,
  payload,
  series,
  timezone,
}: {
  active?: boolean;
  payload?: Array<{ payload: HistoryBucket }>;
  series: HistorySeries;
  timezone: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const bucket = payload[0].payload;

  return (
    <div className="rounded-xl border border-sky-100 bg-white p-3 text-xs shadow-md">
      <div className="font-semibold text-slate-900">
        {formatAbsoluteTimestamp(bucket.bucketStart, timezone)}
      </div>
      <div className="mt-0.5 text-[11px] text-slate-500">
        Samples: <span className="tabular-nums font-medium text-slate-700">{bucket.sampleCount}</span>
        {bucket.incomplete && (
          <span className="ml-1.5 text-amber-700">(Partial)</span>
        )}
      </div>

      <div className="mt-2 space-y-1 border-t border-slate-100 pt-2 tabular-nums">
        {series.aggregationMethod === 'avg_max_gust' && (
          <>
            <div className="flex justify-between gap-3">
              <span className="text-slate-600">Mean:</span>
              <span className="font-semibold text-slate-900">
                {bucket.avg !== null ? `${bucket.avg} ${series.unit}` : '— (No data)'}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-600">Max Gust:</span>
              <span className="font-semibold text-slate-900">
                {bucket.maxGust !== null && bucket.maxGust !== undefined
                  ? `${bucket.maxGust} ${series.unit}`
                  : '—'}
              </span>
            </div>
          </>
        )}

        {series.aggregationMethod === 'avg_min_max' && (
          <>
            <div className="flex justify-between gap-3">
              <span className="text-slate-600">Mean:</span>
              <span className="font-semibold text-slate-900">
                {bucket.avg !== null ? `${bucket.avg} ${series.unit}` : '— (No data)'}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-600">Min / Max:</span>
              <span className="font-medium text-slate-700">
                {bucket.min !== null && bucket.max !== null
                  ? `${bucket.min} / ${bucket.max} ${series.unit}`
                  : '—'}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function HistoricalChartPanel({
  sensors,
  seriesList,
  summaries = [],
  preset,
  onPresetChange,
  customFromDate,
  customToDate,
  onCustomDateChange,
  isLoading,
  timezone,
}: {
  sensors: Sensor[];
  seriesList: HistorySeries[];
  summaries?: SensorHealthSummary[];
  windRose?: WindRoseBin[];
  preset: HistoryRangePreset;
  onPresetChange: (preset: HistoryRangePreset) => void;
  customFromDate: string;
  customToDate: string;
  onCustomDateChange: (from: string, to: string) => void;
  isLoading: boolean;
  timezone: string;
  isDemo?: boolean;
}) {
  const [selectedMetric, setSelectedMetric] =
    useState<HistoricalMetricOption>('temperature');

  // Keep only the first installed sensor per allowed metric (deduplicating multi-station temperature sensors)
  const sensorByMetric = useMemo(() => {
    const map = new Map<HistoricalMetricOption, Sensor>();
    for (const opt of HISTORICAL_METRIC_OPTIONS) {
      const match = sensors.find((s) => s.installed && s.type === opt.type);
      if (match) map.set(opt.type, match);
    }
    return map;
  }, [sensors]);

  const activeOption =
    HISTORICAL_METRIC_OPTIONS.find((o) => o.type === selectedMetric) ??
    HISTORICAL_METRIC_OPTIONS[0];
  const activeSensor = sensorByMetric.get(selectedMetric) ?? null;

  const activeSummary = useMemo(() => {
    if (!activeSensor) return null;
    return (
      summaries.find((s) => s.sensor.sensorId === activeSensor.sensorId) ?? null
    );
  }, [activeSensor, summaries]);

  const activeSeries = useMemo(() => {
    if (!activeSensor) return null;
    return (
      seriesList.find((s) => s.sensorId === activeSensor.sensorId) ??
      seriesList.find((s) => s.type === selectedMetric) ??
      null
    );
  }, [activeSensor, selectedMetric, seriesList]);

  const hasValidBuckets = Boolean(
    activeSeries?.buckets.some((b) => b.avg !== null),
  );

  return (
    <section aria-label="Historical Weather Analytics" className="space-y-4">
      <div className="rounded-3xl border border-sky-100 bg-white p-4 shadow-[0_6px_22px_rgba(14,116,144,0.05)]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Historical Analytics
              </h2>
              {activeSummary && activeSummary.freshness !== 'fresh' && (
                <FreshnessBadge
                  status={activeSummary.freshness}
                  ageLabel={
                    activeSummary.freshness === 'stale'
                      ? formatAgeDuration(activeSummary.ageSeconds)
                      : undefined
                  }
                />
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {timezone} · Gaps shown without interpolation
            </p>
          </div>
        </div>

        <div className="mt-3 space-y-2.5">
          <select
            aria-label="Select historical weather metric"
            value={selectedMetric}
            onChange={(e) =>
              setSelectedMetric(e.target.value as HistoricalMetricOption)
            }
            className="interactive-control w-full rounded-2xl border border-sky-100 bg-[#f6faff] px-3 py-2 text-xs font-medium text-slate-900 hover:border-sky-200 focus:border-sky-500 focus:outline-none"
          >
            {HISTORICAL_METRIC_OPTIONS.map((opt) => (
              <option key={opt.type} value={opt.type}>
                {opt.label} ({opt.unit})
              </option>
            ))}
          </select>

          <div
            role="tablist"
            aria-label="Historical range presets"
            className="grid grid-cols-5 gap-1 rounded-2xl border border-sky-100 bg-[#f6faff] p-1"
          >
            {PRESET_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={preset === tab.id}
                onClick={() => onPresetChange(tab.id)}
                className={`interactive-control rounded-xl py-1.5 text-xs font-medium ${
                  preset === tab.id
                    ? 'bg-white text-sky-900 shadow-2xs'
                    : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {preset === 'custom' && (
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

        {activeSeries && (
          <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
            <Info className="h-3.5 w-3.5 shrink-0 text-sky-500" aria-hidden="true" />
            <span>{aggregationLabel(activeSeries)}</span>
          </div>
        )}

        <div className="mt-3 h-60 w-full">
          {isLoading ? (
            <div className="h-full w-full animate-pulse rounded-2xl bg-sky-50" />
          ) : !activeSensor ? (
            <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-sky-200 px-4 text-center text-xs text-slate-500">
              {activeOption.label} sensor is not installed on this station.
            </div>
          ) : !activeSeries || !hasValidBuckets ? (
            <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-sky-200 px-4 text-center text-xs text-slate-500">
              {activeSummary?.freshness === 'offline'
                ? `${activeOption.label} sensor is offline — no historical readings available for this range.`
                : `No valid historical ${activeOption.label.toLowerCase()} readings available for this range.`}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={activeSeries.buckets} margin={{ top: 8, right: 6, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef4fc" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'var(--font-plus-jakarta), sans-serif' }}
                  minTickGap={24}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'var(--font-plus-jakarta), sans-serif' }}
                  unit={` ${activeSeries.unit}`}
                  width={52}
                  domain={
                    selectedMetric === 'wind_speed'
                      ? [0, 'auto']
                      : selectedMetric === 'humidity'
                        ? [0, 100]
                        : ['auto', 'auto']
                  }
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={
                    <CustomTooltip series={activeSeries} timezone={timezone} />
                  }
                />
                <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'var(--font-plus-jakarta), sans-serif' }} />

                {activeSeries.aggregationMethod === 'avg_max_gust' && (
                  <>
                    <Line
                      type="monotone"
                      dataKey="avg"
                      name={`Mean (${activeSeries.unit})`}
                      stroke="#0284c7"
                      strokeWidth={2}
                      dot={false}
                      connectNulls={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="maxGust"
                      name={`Max Gust (${activeSeries.unit})`}
                      stroke="#64748b"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      dot={false}
                      connectNulls={false}
                    />
                  </>
                )}

                {activeSeries.aggregationMethod === 'avg_min_max' && (
                  <>
                    <Line
                      type="monotone"
                      dataKey="max"
                      name={`Max (${activeSeries.unit})`}
                      stroke="#94a3b8"
                      strokeWidth={1.2}
                      strokeDasharray="3 3"
                      dot={false}
                      connectNulls={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="avg"
                      name={`Mean (${activeSeries.unit})`}
                      stroke="#0284c7"
                      strokeWidth={2}
                      dot={false}
                      connectNulls={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="min"
                      name={`Min (${activeSeries.unit})`}
                      stroke="#64748b"
                      strokeWidth={1.2}
                      strokeDasharray="3 3"
                      dot={false}
                      connectNulls={false}
                    />
                  </>
                )}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </section>
  );
}
