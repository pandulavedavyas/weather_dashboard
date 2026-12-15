'use client';

import React, { useId } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Droplets, WifiOff } from 'lucide-react';
import {
  formatAbsoluteTimestamp,
  formatAgeDuration,
  type BackendConnectionStatus,
  type HistoryBucket,
  type HistorySeries,
  type HumidityRangePreset,
  type SensorHealthSummary,
} from '@/services/weather-service';
import { FreshnessBadge } from '@/components/ui/status-badge';

const RANGE_OPTIONS: Array<{ id: HumidityRangePreset; label: string; title: string }> = [
  { id: '24h', label: '24h', title: 'Last 24 hours' },
  { id: '7d', label: '7d', title: 'Last 7 days' },
  { id: '30d', label: '30d', title: 'Last 30 days' },
];

function HumidityTooltip({
  active,
  payload,
  unit,
  timezone,
}: {
  active?: boolean;
  payload?: Array<{ payload: HistoryBucket }>;
  unit: string;
  timezone: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const b = payload[0].payload;

  return (
    <div className="rounded-xl border border-sky-100 bg-white px-3 py-2 text-[11px] shadow-md">
      <div className="font-semibold text-slate-900">
        {formatAbsoluteTimestamp(b.bucketStart, timezone)}
      </div>
      <div className="mt-1 space-y-0.5 tabular-nums text-slate-700">
        <div>
          Humidity:{' '}
          <strong className="font-bold text-slate-900">
            {b.avg !== null ? `${b.avg}${unit}` : '— (No data)'}
          </strong>
        </div>
        {b.min !== null && b.max !== null && (
          <div className="text-slate-500">
            Min {b.min}{unit} / Max {b.max}{unit}
          </div>
        )}
        <div className="text-[10px] text-slate-400">
          {b.sampleCount} samples{b.incomplete ? ' · Partial' : ''}
        </div>
      </div>
    </div>
  );
}

export function HumidityTrendChart({
  humiditySummary,
  series,
  rangePreset,
  onRangePresetChange,
  isLoading,
  connectionStatus,
  timezone,
  isDemo,
}: {
  humiditySummary: SensorHealthSummary | null;
  series: HistorySeries | null;
  rangePreset: HumidityRangePreset;
  onRangePresetChange: (preset: HumidityRangePreset) => void;
  isLoading: boolean;
  connectionStatus: BackendConnectionStatus;
  timezone: string;
  isDemo: boolean;
}) {
  const gradientId = useId();
  const unit = series?.unit || humiditySummary?.sensor.unit || '%';
  const buckets = series?.buckets ?? [];
  const hasAnyValidBucket = buckets.some((b) => b.avg !== null);

  const formatAxisTime = (label: string, idx: number) => {
    const bucket = buckets[idx];
    if (!bucket) return label;
    const ms = Date.parse(bucket.bucketStart);
    if (!Number.isFinite(ms)) return label;

    if (rangePreset === '24h') {
      return new Intl.DateTimeFormat('en-IN', {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(ms));
    }

    return new Intl.DateTimeFormat('en-IN', {
      timeZone: timezone,
      day: '2-digit',
      month: 'short',
    }).format(new Date(ms));
  };

  const showSensorBadge =
    humiditySummary &&
    (humiditySummary.freshness === 'offline' ||
      humiditySummary.freshness === 'stale' ||
      humiditySummary.freshness === 'no_data');

  return (
    <section
      aria-label="Humidity Trend Graph"
      className="rounded-3xl border border-sky-100 bg-white p-4 shadow-[0_6px_22px_rgba(14,116,144,0.05)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Humidity Trend
            </h2>
            {showSensorBadge && humiditySummary && (
              <FreshnessBadge
                status={humiditySummary.freshness}
                ageLabel={
                  humiditySummary.freshness === 'stale'
                    ? formatAgeDuration(humiditySummary.ageSeconds)
                    : undefined
                }
              />
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Changes in campus humidity over time.
          </p>
        </div>

        {/* Selectable Time-Range Controls */}
        <div
          role="tablist"
          aria-label="Humidity trend time range"
          className="inline-flex rounded-xl border border-sky-100 bg-[#f6faff] p-0.5"
        >
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="tab"
              title={opt.title}
              aria-selected={rangePreset === opt.id}
              onClick={() => onRangePresetChange(opt.id)}
              className={`interactive-control rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                rangePreset === opt.id
                  ? 'bg-white text-sky-900 shadow-2xs'
                  : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Backend unreachable indicator */}
      {connectionStatus === 'unreachable' && (
        <div
          role="status"
          className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/75 px-3 py-2 text-[11px] text-rose-900"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-rose-700" aria-hidden="true" />
          <span>
            {hasAnyValidBucket
              ? 'Backend unavailable — displaying last received humidity history.'
              : 'Backend unavailable — unable to load humidity history.'}
          </span>
        </div>
      )}

      {/* Offline / Stale sensor status notice when historical points are still visible */}
      {humiditySummary &&
        (humiditySummary.freshness === 'offline' ||
          humiditySummary.freshness === 'stale') &&
        hasAnyValidBucket && (
          <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-1.5 text-[11px] text-amber-900">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              {humiditySummary.freshness === 'offline'
                ? 'Humidity sensor offline — showing last available historical readings.'
                : `Humidity sensor reading is stale (${formatAgeDuration(humiditySummary.ageSeconds)}).`}
            </span>
          </div>
        )}

      <div className="mt-3 h-48 w-full">
        {!humiditySummary ? (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-sky-100 bg-[#f8fbff] px-4 text-center text-xs text-slate-500">
            <Droplets className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <span>Humidity sensor not configured.</span>
          </div>
        ) : isLoading ? (
          <div
            aria-busy="true"
            aria-label="Loading humidity trend"
            className="h-full w-full animate-pulse rounded-2xl bg-sky-50"
          />
        ) : !hasAnyValidBucket ? (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-sky-100 bg-[#f8fbff] px-4 text-center text-xs text-slate-500">
            <Droplets className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <span>No humidity history available yet.</span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={buckets}
              margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0891b2" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="#0891b2" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef4fc" />
              <XAxis
                dataKey="label"
                tickFormatter={formatAxisTime}
                tick={{
                  fill: '#64748b',
                  fontSize: 10,
                  fontFamily: 'var(--font-plus-jakarta), sans-serif',
                }}
                minTickGap={26}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{
                  fill: '#64748b',
                  fontSize: 10,
                  fontFamily: 'var(--font-plus-jakarta), sans-serif',
                }}
                unit={unit}
                width={44}
                domain={[0, 100]}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<HumidityTooltip unit={unit} timezone={timezone} />}
              />
              <Area
                type="monotone"
                dataKey="avg"
                name={`Humidity (${unit})`}
                stroke="#0891b2"
                strokeWidth={2.25}
                fill={`url(#${gradientId})`}
                dot={false}
                activeDot={{
                  r: 4,
                  fill: '#0891b2',
                  stroke: '#ffffff',
                  strokeWidth: 2,
                }}
                connectNulls={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
