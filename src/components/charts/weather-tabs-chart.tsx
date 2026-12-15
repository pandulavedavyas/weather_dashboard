'use client';

import React, { useId, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Cloud,
  CloudLightning,
  CloudRain,
  Snowflake,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import {
  degreesToCompass16,
  formatAbsoluteTimestamp,
  formatAgeDuration,
  getLocalDateKey,
  type HistoryBucket,
  type HistorySeries,
  type RainDetectionResult,
  type SensorHealthSummary,
} from '@/services/weather-service';
import { FreshnessBadge } from '@/components/ui/status-badge';

type OverviewGraphTab = 'temperature' | 'precipitation' | 'wind';

interface HourlyPoint {
  bucketStart: string;
  shortHour: string;
  value: number | null;
  min: number | null;
  max: number | null;
  maxGust: number | null;
  windDirDeg: number | null;
  sampleCount: number;
  resetDetected: boolean;
  labelText: string;
}

export interface DailySummaryTile {
  dateKey: string;
  dayLabel: string;
  dateLabel: string;
  isToday: boolean;
  highC: number | null;
  lowC: number | null;
  avgC: number | null;
  rainValue: number | null;
  rainUnit: string | null;
  avgHumidity: number | null;
  maxUv: number | null;
  hasAnyData: boolean;
}

const FONT_STYLE = {
  fill: '#64748b',
  fontSize: 10,
  fontFamily: 'var(--font-plus-jakarta), sans-serif',
};

const LABEL_STYLE = {
  fill: '#0f172a',
  fontSize: 10,
  fontWeight: 600,
  fontFamily: 'var(--font-plus-jakarta), sans-serif',
};

function formatShortHour(iso: string, timezone: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(ms));
}

/**
 * Computes evenly spaced non-overlapping on-graph value labels and matching X-axis ticks.
 */
function buildEvenlySpacedLabels(
  values: Array<number | null>,
  hours: string[],
  formatValue: (val: number) => string,
  skipZero = false,
): { labels: string[]; ticks: string[] } {
  const step = values.length > 12 ? 3 : Math.max(1, Math.ceil(values.length / 7));
  const keepIndices = new Set<number>();
  const ticks: string[] = [];

  for (let i = 0; i < values.length; i += step) {
    if (hours[i]) ticks.push(hours[i]);
    if (values[i] !== null && (!skipZero || (values[i] as number) > 0)) {
      keepIndices.add(i);
    } else if (
      i + 1 < values.length &&
      values[i + 1] !== null &&
      (!skipZero || (values[i + 1] as number) > 0) &&
      !keepIndices.has(i - 1)
    ) {
      // Shift by one bucket when target index falls on a missing gap
      keepIndices.add(i + 1);
    }
  }

  // Ensure the latest valid measurement has a visible label without crowding its neighbor
  let lastValid = -1;
  for (let i = values.length - 1; i >= 0; i--) {
    if (values[i] !== null && (!skipZero || (values[i] as number) > 0)) {
      lastValid = i;
      break;
    }
  }
  if (lastValid >= 0) {
    keepIndices.delete(lastValid - 1);
    keepIndices.add(lastValid);
  }

  const labels = values.map((v, idx) =>
    v !== null && keepIndices.has(idx) ? formatValue(v) : '',
  );

  return { labels, ticks };
}

function HourlyChartTooltip({
  active,
  payload,
  tab,
  unit,
  timezone,
}: {
  active?: boolean;
  payload?: Array<{ payload: HourlyPoint }>;
  tab: OverviewGraphTab;
  unit: string;
  timezone: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0].payload;
  const compass =
    p.windDirDeg !== null ? degreesToCompass16(p.windDirDeg) : null;

  return (
    <div className="rounded-xl border border-sky-100 bg-white px-3 py-2 text-[11px] shadow-md">
      <div className="font-semibold text-slate-900">
        {formatAbsoluteTimestamp(p.bucketStart, timezone)}
      </div>
      <div className="mt-1 space-y-0.5 tabular-nums text-slate-700">
        {tab === 'temperature' && (
          <>
            <div>
              Mean:{' '}
              <strong className="text-slate-900">
                {p.value !== null ? `${p.value} ${unit}` : '— (No data)'}
              </strong>
            </div>
            {p.min !== null && p.max !== null && (
              <div className="text-slate-500">
                Min {p.min} / Max {p.max} {unit}
              </div>
            )}
          </>
        )}

        {tab === 'precipitation' && (
          <>
            <div>
              {unit === 'mm' ? 'Hourly Total:' : 'Mean Rate:'}{' '}
              <strong className="text-slate-900">
                {p.value !== null ? `${p.value} ${unit}` : '— (No data)'}
              </strong>
            </div>
            {p.resetDetected && (
              <div className="text-amber-700">Tipping-bucket counter reset handled</div>
            )}
          </>
        )}

        {tab === 'wind' && (
          <>
            <div>
              Mean Speed:{' '}
              <strong className="text-slate-900">
                {p.value !== null ? `${p.value} ${unit}` : '— (No data)'}
              </strong>
            </div>
            {p.maxGust !== null && (
              <div className="text-slate-500">
                Max Gust: {p.maxGust} {unit}
              </div>
            )}
            {compass && (
              <div className="text-slate-500">
                Direction: {compass} ({p.windDirDeg}°)
              </div>
            )}
          </>
        )}

        <div className="text-[10px] text-slate-400">
          {p.sampleCount} samples
        </div>
      </div>
    </div>
  );
}

function DailyConditionIcon({ item }: { item: DailySummaryTile }) {
  if (!item.hasAnyData) {
    return <Thermometer className="h-4 w-4 text-slate-300" aria-hidden="true" />;
  }

  const rainMm = item.rainValue ?? 0;
  const hasMeasurableRain =
    item.rainValue !== null &&
    (item.rainUnit === 'mm' ? rainMm > 0.2 : rainMm > 0.1);

  if (hasMeasurableRain) {
    if (item.avgC !== null && item.avgC <= 2) {
      return <Snowflake className="h-4 w-4 text-sky-600" aria-hidden="true" />;
    }
    if (item.rainUnit === 'mm' && rainMm >= 15) {
      return <CloudLightning className="h-4 w-4 text-sky-700" aria-hidden="true" />;
    }
    return <CloudRain className="h-4 w-4 text-sky-600" aria-hidden="true" />;
  }

  if (
    item.avgHumidity !== null &&
    item.avgHumidity >= 85 &&
    (item.maxUv === null || item.maxUv <= 2)
  ) {
    return <Cloud className="h-4 w-4 text-slate-500" aria-hidden="true" />;
  }

  return <Sun className="h-4 w-4 text-amber-500" aria-hidden="true" />;
}

/**
 * Compact hourly tabbed graph embedded directly inside the main weather module (no standalone card).
 */
export function HourlyTabsGraph({
  summaries,
  hourlySeries,
  rainDetection,
  timezone,
}: {
  summaries: SensorHealthSummary[];
  hourlySeries: HistorySeries[];
  rainDetection: RainDetectionResult;
  timezone: string;
}) {
  const [activeTab, setActiveTab] = useState<OverviewGraphTab>('temperature');
  const gradientId = useId();

  const tempSummary =
    summaries.find((s) => s.sensor.type === 'temperature') ?? null;
  const rainAccumSummary =
    summaries.find(
      (s) => s.sensor.type === 'rainfall' && s.sensor.rainfallKind === 'accumulation_mm',
    ) ?? null;
  const rainRateSummary =
    summaries.find(
      (s) => s.sensor.type === 'rainfall' && s.sensor.rainfallKind === 'rate_mm_per_h',
    ) ?? null;
  const activeRainSummary = rainAccumSummary ?? rainRateSummary;
  const windSummary =
    summaries.find((s) => s.sensor.type === 'wind_speed') ?? null;

  const tempHourly =
    hourlySeries.find((s) => s.type === 'temperature') ?? null;
  const rainHourly =
    hourlySeries.find(
      (s) => s.type === 'rainfall' && s.rainfallKind === 'accumulation_mm',
    ) ??
    hourlySeries.find((s) => s.type === 'rainfall') ??
    null;
  const windHourly =
    hourlySeries.find((s) => s.type === 'wind_speed') ?? null;
  const windDirHourly =
    hourlySeries.find((s) => s.type === 'wind_direction') ?? null;

  const activeSummary =
    activeTab === 'temperature'
      ? tempSummary
      : activeTab === 'precipitation'
        ? activeRainSummary
        : windSummary;

  const activeSeries: HistorySeries | null =
    activeTab === 'temperature'
      ? tempHourly
      : activeTab === 'precipitation'
        ? rainHourly
        : windHourly;

  const unit =
    activeSeries?.unit ||
    activeSummary?.sensor.unit ||
    (activeTab === 'temperature'
      ? '°C'
      : activeTab === 'precipitation'
        ? 'mm'
        : 'km/h');

  const { chartData, ticks } = useMemo<{
    chartData: HourlyPoint[];
    ticks: string[];
  }>(() => {
    const buckets: HistoryBucket[] = activeSeries?.buckets ?? [];
    if (buckets.length === 0) return { chartData: [], ticks: [] };

    const hours = buckets.map((b) => formatShortHour(b.bucketStart, timezone));
    const rawValues = buckets.map((b) => {
      if (activeTab === 'precipitation') {
        return activeSeries?.aggregationMethod === 'sum'
          ? b.sum ?? null
          : b.avg ?? null;
      }
      return b.avg ?? null;
    });

    const { labels, ticks: xTicks } = buildEvenlySpacedLabels(
      rawValues,
      hours,
      (val) => {
        if (activeTab === 'temperature') return `${Math.round(val)}°`;
        if (activeTab === 'precipitation') return `${Math.round(val * 10) / 10}`;
        return `${Math.round(val)}`;
      },
      activeTab === 'precipitation',
    );

    const windDirByStart = new Map<string, number | null>();
    if (activeTab === 'wind' && windDirHourly) {
      for (const wb of windDirHourly.buckets) {
        windDirByStart.set(wb.bucketStart, wb.circularMeanDeg ?? null);
      }
    }

    const points = buckets.map((b, idx) => ({
      bucketStart: b.bucketStart,
      shortHour: hours[idx],
      value: rawValues[idx],
      min: b.min ?? null,
      max: b.max ?? null,
      maxGust: b.maxGust ?? null,
      windDirDeg: windDirByStart.get(b.bucketStart) ?? null,
      sampleCount: b.sampleCount,
      resetDetected: Boolean(b.resetDetected),
      labelText: labels[idx],
    }));

    return { chartData: points, ticks: xTicks };
  }, [activeSeries, activeTab, timezone, windDirHourly]);

  const hasValidChartData = chartData.some((d) => d.value !== null);

  const tabItems: Array<{
    id: OverviewGraphTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'temperature', label: 'Temperature', icon: Thermometer },
    { id: 'precipitation', label: 'Precipitation', icon: CloudRain },
    { id: 'wind', label: 'Wind', icon: Wind },
  ];

  const subtitleText =
    activeTab === 'temperature'
      ? `Observed (${unit}) · Last 24h`
      : activeTab === 'precipitation'
        ? `${unit === 'mm' ? 'Hourly total' : 'Mean rate'} (${unit}) · Last 24h`
        : `Wind speed (${unit}) · Last 24h`;

  const unavailableMessage = !activeSummary
    ? `${
        activeTab === 'temperature'
          ? 'Temperature'
          : activeTab === 'precipitation'
            ? 'Rainfall'
            : 'Wind speed'
      } sensor not installed on this station.`
    : activeTab === 'precipitation' && rainDetection.status === 'unavailable' && !hasValidChartData
      ? `${rainDetection.label} (${rainDetection.reason}).`
      : `No valid ${activeTab} readings available in the last 24 hours.`;

  return (
    <div className="flex w-full flex-col justify-center">
      {/* Compact Tabs & Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Weather metric graph tabs"
          className="inline-flex w-full rounded-2xl border border-sky-100 bg-[#f6faff] p-1 sm:w-auto"
        >
          {tabItems.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <motion.button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                whileTap={{ scale: 0.96 }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
                onClick={() => setActiveTab(id)}
                className={`flex flex-1 items-center justify-center gap-1 rounded-xl px-2.5 py-1 text-[11px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284c7] sm:flex-initial ${
                  active
                    ? 'border border-sky-200/80 bg-white font-semibold text-[#0284c7] shadow-2xs'
                    : 'font-medium text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </motion.button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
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
          <span className="text-[10px] font-medium text-slate-500">
            {subtitleText}
          </span>
        </div>
      </div>

      {/* Compact Embedded Hourly Graph */}
      <div className="mt-2 h-28 w-full sm:h-32">
        {!activeSummary || !hasValidChartData ? (
          <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-sky-100 bg-[#f8fbff] px-3 text-center text-xs text-slate-500">
            {unavailableMessage}
          </div>
        ) : activeTab === 'precipitation' ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 18, right: 8, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef4fc" vertical={false} />
              <XAxis
                dataKey="shortHour"
                ticks={ticks}
                padding={{ left: 6, right: 6 }}
                tick={FONT_STYLE}
                height={18}
                tickMargin={3}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={FONT_STYLE}
                width={28}
                tickMargin={4}
                domain={[0, 'auto']}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={
                  <HourlyChartTooltip tab={activeTab} unit={unit} timezone={timezone} />
                }
              />
              <Bar
                dataKey="value"
                name={`Precipitation (${unit})`}
                fill="#0284c7"
                radius={[4, 4, 0, 0]}
                maxBarSize={14}
              >
                <LabelList dataKey="labelText" position="top" offset={4} style={LABEL_STYLE} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 18, right: 10, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0284c7" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#0284c7" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef4fc" vertical={false} />
              <XAxis
                dataKey="shortHour"
                ticks={ticks}
                padding={{ left: 10, right: 10 }}
                tick={FONT_STYLE}
                height={18}
                tickMargin={3}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={FONT_STYLE}
                tickFormatter={(val) =>
                  activeTab === 'temperature' ? `${val}°` : `${val}`
                }
                width={30}
                tickMargin={4}
                domain={
                  activeTab === 'wind'
                    ? [0, (dataMax: number) => Math.ceil(dataMax + 2)]
                    : [
                        (dataMin: number) => Math.floor(dataMin - 1),
                        (dataMax: number) => Math.ceil(dataMax + 2),
                      ]
                }
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={
                  <HourlyChartTooltip tab={activeTab} unit={unit} timezone={timezone} />
                }
              />
              <Area
                type="monotone"
                dataKey="value"
                name={
                  activeTab === 'temperature'
                    ? `Temperature (${unit})`
                    : `Wind (${unit})`
                }
                stroke="#0284c7"
                strokeWidth={2}
                fill={`url(#${gradientId})`}
                dot={{ r: 2, fill: '#0284c7', strokeWidth: 0 }}
                activeDot={{ r: 4, fill: '#0284c7', stroke: '#ffffff', strokeWidth: 2 }}
                connectNulls={false}
              >
                <LabelList dataKey="labelText" position="top" offset={6} style={LABEL_STYLE} />
              </Area>
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

/**
 * Horizontal row of observed daily summaries embedded inside the main weather module.
 */
export function DailySummaryStrip({
  dailySeries,
  timezone,
  referenceNowMs,
}: {
  dailySeries: HistorySeries[];
  timezone: string;
  referenceNowMs: number;
}) {
  const dailyTiles = useMemo<DailySummaryTile[]>(() => {
    const tempDaily =
      dailySeries.find((s) => s.type === 'temperature') ?? null;
    const rainDaily =
      dailySeries.find(
        (s) => s.type === 'rainfall' && s.rainfallKind === 'accumulation_mm',
      ) ??
      dailySeries.find((s) => s.type === 'rainfall') ??
      null;
    const humDaily =
      dailySeries.find((s) => s.type === 'humidity') ?? null;
    const uvDaily =
      dailySeries.find((s) => s.type === 'uv_index') ?? null;

    const anchorBuckets =
      tempDaily?.buckets ??
      rainDaily?.buckets ??
      humDaily?.buckets ??
      [];
    if (anchorBuckets.length === 0) return [];

    const todayKey = getLocalDateKey(referenceNowMs, timezone);
    const rainByKey = new Map<string, HistoryBucket>();
    for (const b of rainDaily?.buckets ?? []) {
      rainByKey.set(getLocalDateKey(Date.parse(b.bucketStart), timezone), b);
    }
    const humByKey = new Map<string, HistoryBucket>();
    for (const b of humDaily?.buckets ?? []) {
      humByKey.set(getLocalDateKey(Date.parse(b.bucketStart), timezone), b);
    }
    const uvByKey = new Map<string, HistoryBucket>();
    for (const b of uvDaily?.buckets ?? []) {
      uvByKey.set(getLocalDateKey(Date.parse(b.bucketStart), timezone), b);
    }
    const tempByKey = new Map<string, HistoryBucket>();
    for (const b of tempDaily?.buckets ?? []) {
      tempByKey.set(getLocalDateKey(Date.parse(b.bucketStart), timezone), b);
    }

    const tiles: DailySummaryTile[] = [];
    const seenKeys = new Set<string>();
    for (const b of anchorBuckets) {
      const ms = Date.parse(b.bucketStart);
      if (!Number.isFinite(ms)) continue;
      const dateKey = getLocalDateKey(ms, timezone);
      if (seenKeys.has(dateKey)) continue;
      seenKeys.add(dateKey);

      const tb = tempByKey.get(dateKey);
      const rb = rainByKey.get(dateKey);
      const hb = humByKey.get(dateKey);
      const ub = uvByKey.get(dateKey);

      const highC = tb?.max ?? null;
      const lowC = tb?.min ?? null;
      const avgC = tb?.avg ?? null;
      const rainValue =
        rb === undefined
          ? null
          : rainDaily?.aggregationMethod === 'sum'
            ? (rb.sum ?? null)
            : (rb.avg ?? null);
      const avgHumidity = hb?.avg ?? null;
      const maxUv = ub?.max ?? ub?.avg ?? null;

      const isToday = dateKey === todayKey;
      const dayLabel = isToday
        ? 'Today'
        : new Intl.DateTimeFormat('en-IN', {
            timeZone: timezone,
            weekday: 'short',
          }).format(new Date(ms));
      const dateLabel = new Intl.DateTimeFormat('en-IN', {
        timeZone: timezone,
        day: '2-digit',
        month: 'short',
      }).format(new Date(ms));

      tiles.push({
        dateKey,
        dayLabel,
        dateLabel,
        isToday,
        highC,
        lowC,
        avgC,
        rainValue,
        rainUnit: rainDaily?.unit ?? null,
        avgHumidity,
        maxUv,
        hasAnyData:
          highC !== null ||
          lowC !== null ||
          rainValue !== null ||
          avgHumidity !== null,
      });
    }

    return tiles.slice(-7);
  }, [dailySeries, referenceNowMs, timezone]);

  return (
    <div className="mt-3.5 border-t border-slate-100 pt-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-slate-900">
          Daily Sensor Summary
        </h3>
        <span className="text-[11px] text-slate-500">
          Observed past {dailyTiles.length > 0 ? dailyTiles.length : 7} days · High / Low
        </span>
      </div>

      {dailyTiles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-sky-100 bg-[#f8fbff] px-3 py-2.5 text-center text-xs text-slate-500">
          No daily historical sensor summary available yet.
        </div>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-1 md:grid md:grid-cols-7 md:overflow-visible md:pb-0">
          {dailyTiles.map((item) => (
            <div
              key={item.dateKey}
              className={`flex min-w-[74px] shrink-0 flex-col items-center justify-between gap-1 rounded-2xl border px-2 py-2 text-center md:min-w-0 ${
                item.isToday
                  ? 'border-sky-200 bg-sky-50/70'
                  : 'border-sky-100 bg-[#f8fbff]'
              }`}
            >
              <div>
                <p
                  className={`text-[11px] font-semibold ${
                    item.isToday ? 'text-[#0284c7]' : 'text-slate-900'
                  }`}
                >
                  {item.dayLabel}
                </p>
                <p className="text-[10px] text-slate-500">{item.dateLabel}</p>
              </div>

              <div className="flex h-6 w-6 items-center justify-center rounded-lg border border-sky-100/80 bg-white">
                <DailyConditionIcon item={item} />
              </div>

              <div className="space-y-0.5 tabular-nums">
                <div className="flex items-center justify-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-slate-900">
                    {item.highC !== null ? `${Math.round(item.highC)}°` : '—'}
                  </span>
                  <span className="text-slate-400">
                    {item.lowC !== null ? `${Math.round(item.lowC)}°` : '—'}
                  </span>
                </div>
                {item.rainValue !== null && item.rainValue > 0.2 && (
                  <p className="text-[10px] font-medium text-sky-700">
                    {Math.round(item.rainValue * 10) / 10} {item.rainUnit ?? 'mm'}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
