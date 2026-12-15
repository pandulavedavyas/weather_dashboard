'use client';

import React from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronRight } from 'lucide-react';
import {
  formatAbsoluteTimestamp,
  type HistoryBucket,
  type HistorySeries,
} from '@/services/weather-service';

function CompactTempTooltip({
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
          Mean:{' '}
          <strong className="text-slate-900">
            {b.avg !== null ? `${b.avg} ${unit}` : '— (No data)'}
          </strong>
        </div>
        {b.min !== null && b.max !== null && (
          <div className="text-slate-500">
            Min {b.min} / Max {b.max} {unit}
          </div>
        )}
        <div className="text-[10px] text-slate-400">
          {b.sampleCount} samples
        </div>
      </div>
    </div>
  );
}

export function Temperature24hChart({
  series,
  timezone,
  isDemo,
  onOpenAnalyticsTab,
}: {
  series: HistorySeries | null;
  timezone: string;
  isDemo: boolean;
  onOpenAnalyticsTab: () => void;
}) {
  const unit = series?.unit || '°C';
  const buckets = series?.buckets ?? [];

  const formatShortHour = (label: string, idx: number) => {
    const bucket = buckets[idx];
    if (!bucket) return label;
    const ms = Date.parse(bucket.bucketStart);
    if (!Number.isFinite(ms)) return label;
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(ms));
  };

  return (
    <section
      aria-label="24-Hour Temperature History"
      className="rounded-3xl border border-sky-100 bg-white p-4 shadow-[0_6px_22px_rgba(14,116,144,0.05)]"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Temperature History
            </h2>
          </div>
          <p className="text-[11px] text-slate-500">
            Last 24 hours ({unit}) · Gaps shown when missing
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAnalyticsTab}
          className="interactive-control inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-50 hover:text-sky-900"
        >
          <span>Explore</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 h-48 w-full">
        {buckets.length === 0 ? (
          <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-sky-100 bg-[#f8fbff] text-xs text-slate-500">
            No 24-hour temperature telemetry available.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={buckets} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef4fc" />
              <XAxis
                dataKey="label"
                tickFormatter={formatShortHour}
                tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'var(--font-plus-jakarta), sans-serif' }}
                minTickGap={28}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'var(--font-plus-jakarta), sans-serif' }}
                unit={` ${unit}`}
                width={48}
                domain={['auto', 'auto']}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<CompactTempTooltip unit={unit} timezone={timezone} />}
              />
              <Line
                type="monotone"
                dataKey="avg"
                name={`Mean (${unit})`}
                stroke="#0284c7"
                strokeWidth={2.25}
                dot={false}
                activeDot={{ r: 4, fill: '#0284c7', stroke: '#ffffff', strokeWidth: 2 }}
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
