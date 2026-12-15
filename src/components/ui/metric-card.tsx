'use client';

import React from 'react';
import {
  CloudRain,
  Compass,
  Droplets,
  Gauge,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import {
  degreesToCompass16,
  formatAbsoluteTimestamp,
  formatAgeDuration,
  getMissingValueReason,
  type MetricType,
  type SensorHealthSummary,
} from '@/services/weather-service';
import { FreshnessBadge, QualityBadge } from '@/components/ui/status-badge';

function MetricIcon({ type }: { type: MetricType }) {
  const cls = 'h-4 w-4 text-slate-600';
  switch (type) {
    case 'temperature':
      return <Thermometer className={cls} aria-hidden="true" />;
    case 'humidity':
      return <Droplets className={cls} aria-hidden="true" />;
    case 'rainfall':
      return <CloudRain className={cls} aria-hidden="true" />;
    case 'wind_speed':
      return <Wind className={cls} aria-hidden="true" />;
    case 'wind_direction':
      return <Compass className={cls} aria-hidden="true" />;
    case 'pressure':
      return <Gauge className={cls} aria-hidden="true" />;
    case 'uv_index':
      return <Sun className={cls} aria-hidden="true" />;
  }
}

export function MetricCard({
  summary,
  timezone,
  isDemo,
}: {
  summary: SensorHealthSummary;
  timezone: string;
  isDemo: boolean;
}) {
  const { sensor, device, freshness, ageSeconds, latestReading } = summary;
  const ageLabel = formatAgeDuration(ageSeconds);
  const hasValue = latestReading !== null && latestReading.value !== null;
  const isInvalid = latestReading?.quality === 'invalid';
  const compass =
    sensor.type === 'wind_direction' && hasValue
      ? degreesToCompass16(latestReading.value)
      : null;

  const missingReason = !hasValue
    ? getMissingValueReason(latestReading, freshness, device?.status)
    : null;

  const subtitle =
    sensor.type === 'rainfall'
      ? sensor.rainfallKind === 'rate_mm_per_h'
        ? 'Instantaneous rate'
        : 'Cumulative counter'
      : device?.name ?? sensor.sensorId;

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-2xs transition ${
        freshness === 'offline'
          ? 'border-rose-200/80'
          : freshness === 'stale' || isInvalid
            ? 'border-amber-200'
            : 'border-slate-200'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50">
              <MetricIcon type={sensor.type} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 leading-tight">
                {sensor.name}
              </h3>
              <p className="text-[11px] text-slate-500">{subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <FreshnessBadge
              status={freshness}
              ageLabel={freshness === 'stale' ? ageLabel : undefined}
            />
          </div>
        </div>

        <div className="mt-5 flex items-baseline gap-2">
          {hasValue ? (
            <>
              <span
                className={`tabular-nums text-3xl font-semibold tracking-tight ${
                  isInvalid ? 'text-rose-700' : 'text-slate-900'
                }`}
              >
                {latestReading.value}
              </span>
              <span className="text-sm font-medium text-slate-500">
                {latestReading.unit}
              </span>
              {compass && (
                <span className="ml-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-700">
                  {compass}
                </span>
              )}
            </>
          ) : (
            <div className="flex items-baseline gap-2.5">
              <span className="tabular-nums text-3xl font-semibold text-slate-400">
                —
              </span>
              <span className="text-xs font-medium text-slate-500">
                {missingReason}
              </span>
            </div>
          )}
        </div>

        {latestReading && latestReading.quality !== 'valid' && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <QualityBadge quality={latestReading.quality} />
            {latestReading.validationIssue && (
              <span className="text-[11px] text-rose-700">
                {latestReading.validationIssue}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
        <span>
          Measured:{' '}
          <strong className="font-medium text-slate-700">
            {latestReading?.measuredAt ? ageLabel : '—'}
          </strong>
        </span>
        <span className="tabular-nums" title={`Timezone: ${timezone}`}>
          {formatAbsoluteTimestamp(latestReading?.measuredAt, timezone)}
        </span>
      </div>
    </article>
  );
}
