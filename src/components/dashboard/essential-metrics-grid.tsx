'use client';

import React from 'react';
import { CloudRain, Droplets, Gauge, Sun, Wind } from 'lucide-react';
import {
  degreesToCompass16,
  formatAbsoluteTimestamp,
  formatAgeDuration,
  getMissingValueReason,
  type MetricType,
  type RainDetectionResult,
  type SensorHealthSummary,
} from '@/services/weather-service';
import {
  FreshnessBadge,
  QualityBadge,
} from '@/components/ui/status-badge';

interface EssentialSlot {
  key: string;
  label: string;
  summary: SensorHealthSummary;
  subtitle: string;
  icon: React.ReactNode;
  unavailableOverride?: string;
}

export function EssentialMetricsGrid({
  summaries,
  rainDetection,
  timezone,
  isDemo,
}: {
  summaries: SensorHealthSummary[];
  rainDetection: RainDetectionResult;
  timezone: string;
  isDemo: boolean;
}) {
  const findFirst = (
    type: MetricType,
    rainfallKind?: 'rate_mm_per_h' | 'accumulation_mm',
  ) =>
    summaries.find(
      (s) =>
        s.sensor.type === type &&
        (!rainfallKind || s.sensor.rainfallKind === rainfallKind),
    );

  const humidity = findFirst('humidity');
  const rainRate = findFirst('rainfall', 'rate_mm_per_h');
  const windSpeed = findFirst('wind_speed');
  const windDir = findFirst('wind_direction');
  const pressure = findFirst('pressure');
  const uvIndex = findFirst('uv_index');

  const windCompass =
    windDir?.latestReading &&
    windDir.latestReading.value !== null &&
    windDir.latestReading.quality === 'valid'
      ? degreesToCompass16(windDir.latestReading.value)
      : null;

  const slots: EssentialSlot[] = [];
  if (humidity) {
    slots.push({
      key: humidity.sensor.sensorId,
      label: 'Humidity',
      summary: humidity,
      subtitle: 'Relative',
      icon: <Droplets className="h-4 w-4 text-sky-600" aria-hidden="true" />,
    });
  }

  // Intelligent Rain Detection rule:
  // - State A (no_rain): hide unnecessary current-rain detail card from essential cards
  // - State B (rain_detected): show active rainfall rate card prominently
  // - State C (unavailable): show rainfall card with "Rainfall data unavailable" (never 0 or "No rain")
  if (rainRate && rainDetection.status !== 'no_rain') {
    slots.push({
      key: rainRate.sensor.sensorId,
      label: 'Rainfall',
      summary: rainRate,
      subtitle:
        rainDetection.status === 'rain_detected'
          ? rainDetection.label
          : 'Sensor unavailable',
      icon: <CloudRain className="h-4 w-4 text-sky-600" aria-hidden="true" />,
      unavailableOverride:
        rainDetection.status === 'unavailable'
          ? `${rainDetection.label} (${rainDetection.reason})`
          : undefined,
    });
  }

  if (windSpeed) {
    slots.push({
      key: windSpeed.sensor.sensorId,
      label: 'Wind Speed',
      summary: windSpeed,
      subtitle: windCompass ? `Dir ${windCompass}` : 'Anemometer',
      icon: <Wind className="h-4 w-4 text-sky-600" aria-hidden="true" />,
    });
  }

  if (pressure) {
    slots.push({
      key: pressure.sensor.sensorId,
      label: 'Pressure',
      summary: pressure,
      subtitle: 'Barometric',
      icon: <Gauge className="h-4 w-4 text-sky-600" aria-hidden="true" />,
    });
  }

  if (uvIndex) {
    slots.push({
      key: uvIndex.sensor.sensorId,
      label: 'UV Index',
      summary: uvIndex,
      subtitle: 'Solar irradiance',
      icon: <Sun className="h-4 w-4 text-sky-600" aria-hidden="true" />,
    });
  }

  if (slots.length === 0) {
    return null;
  }

  return (
    <section aria-label="Essential Environmental Measurements">
      <div className="mb-2.5 flex items-center justify-between px-0.5">
        <h2 className="text-sm font-semibold text-slate-900">
          Essential Measurements
        </h2>
        <span className="text-[11px] text-slate-500">
          {slots.length} active {slots.length === 1 ? 'metric' : 'metrics'}
        </span>
      </div>

      <div
        className={`grid gap-3 ${
          slots.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
        }`}
      >
        {slots.map(({ key, label, summary, subtitle, icon, unavailableOverride }) => {
          const { freshness, ageSeconds, latestReading, device } = summary;
          const hasValue =
            !unavailableOverride &&
            latestReading !== null &&
            latestReading.value !== null;
          const isInvalid = latestReading?.quality === 'invalid';
          const ageLabel = formatAgeDuration(ageSeconds);

          return (
            <article
              key={key}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-[0_4px_18px_rgba(15,23,42,0.04)] transition ${
                freshness === 'offline'
                  ? 'border-rose-200'
                  : freshness === 'stale' || isInvalid || unavailableOverride
                    ? 'border-amber-200'
                    : 'border-sky-100'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-1.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-sky-100 bg-[#f4f8ff]">
                    {icon}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <FreshnessBadge
                      status={freshness}
                      ageLabel={freshness === 'stale' ? ageLabel : undefined}
                    />
                  </div>
                </div>

                <div className="mt-3">
                  <p className="text-xs font-semibold text-slate-800">{label}</p>
                  <p className="text-[11px] text-slate-500">{subtitle}</p>
                </div>

                <div className="mt-2.5 flex items-baseline gap-1">
                  {hasValue ? (
                    <>
                      <span
                        className={`tabular-nums text-2xl font-bold tracking-tight ${
                          isInvalid ? 'text-rose-700' : 'text-slate-900'
                        }`}
                      >
                        {latestReading.value}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {latestReading.unit}
                      </span>
                    </>
                  ) : (
                    <div className="space-y-0.5">
                      <span className="tabular-nums text-2xl font-semibold text-slate-400">
                        —
                      </span>
                      <p className="text-[11px] font-medium text-slate-500">
                        {unavailableOverride ??
                          getMissingValueReason(
                            latestReading,
                            freshness,
                            device?.status,
                          )}
                      </p>
                    </div>
                  )}
                </div>

                {latestReading && latestReading.quality !== 'valid' && (
                  <div className="mt-2">
                    <QualityBadge quality={latestReading.quality} />
                  </div>
                )}
              </div>

              <div className="mt-3 border-t border-slate-100 pt-2 text-[10px] text-slate-500 tabular-nums">
                {latestReading?.measuredAt ? (
                  <span title={formatAbsoluteTimestamp(latestReading.measuredAt, timezone)}>
                    {ageLabel} ·{' '}
                    {formatAbsoluteTimestamp(latestReading.measuredAt, timezone).split(', ')[1] ??
                      formatAbsoluteTimestamp(latestReading.measuredAt, timezone)}
                  </span>
                ) : (
                  <span>No timestamp</span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
