'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  Gauge,
  Snowflake,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import {
  formatAbsoluteTimestamp,
  formatAgeDuration,
  getMissingValueReason,
  type HistorySeries,
  type RainDetectionResult,
  type SensorHealthSummary,
  type WeatherEffectState,
  type WeatherVisual,
} from '@/services/weather-service';
import {
  FreshnessBadge,
  QualityBadge,
} from '@/components/ui/status-badge';
import { WeatherEffectsLayer } from '@/components/ui/weather-effects-layer';
import {
  DailySummaryStrip,
  HourlyTabsGraph,
} from '@/components/charts/weather-tabs-chart';

function RainDetectionPill({ rainDetection }: { rainDetection: RainDetectionResult }) {
  if (rainDetection.status === 'rain_detected') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-900 tabular-nums">
        <CloudRain className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
        <span>
          {rainDetection.label} · {rainDetection.rateMmPerH} mm/h
        </span>
      </span>
    );
  }

  if (rainDetection.status === 'no_rain') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/80 px-2.5 py-1 text-[11px] font-medium text-emerald-900">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
        <span>{rainDetection.label}</span>
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900"
      title={rainDetection.reason}
    >
      <AlertTriangle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
      <span>{rainDetection.label}</span>
    </span>
  );
}

function ConditionIcon({
  visualKind,
  effectKind,
}: {
  visualKind: WeatherVisual['kind'];
  effectKind: WeatherEffectState['kind'];
}) {
  if (effectKind === 'snow') {
    return <Snowflake className="h-7 w-7 text-sky-600" aria-hidden="true" />;
  }
  switch (visualKind) {
    case 'heavy_rain':
      return <CloudLightning className="h-7 w-7 text-sky-700" aria-hidden="true" />;
    case 'rainy':
      return <CloudRain className="h-7 w-7 text-sky-600" aria-hidden="true" />;
    case 'cloudy':
      return <Cloud className="h-7 w-7 text-slate-600" aria-hidden="true" />;
    case 'cool':
      return <CloudSun className="h-7 w-7 text-sky-600" aria-hidden="true" />;
    case 'clear_sunny':
    case 'warm':
    case 'hot':
      return <Sun className="h-7 w-7 text-amber-500" aria-hidden="true" />;
    default:
      return <Thermometer className="h-7 w-7 text-slate-400" aria-hidden="true" />;
  }
}

export function MobileHero({
  summaries,
  hourlySeries,
  dailySeries,
  rainDetection,
  weatherVisual,
  weatherEffect,
  timezone,
  referenceNowMs,
}: {
  summaries: SensorHealthSummary[];
  hourlySeries: HistorySeries[];
  dailySeries: HistorySeries[];
  rainDetection: RainDetectionResult;
  weatherVisual: WeatherVisual;
  weatherEffect: WeatherEffectState;
  timezone: string;
  referenceNowMs: number;
  isDemo: boolean;
}) {
  const tempSummary = summaries.find((s) => s.sensor.type === 'temperature') ?? null;
  const humiditySummary = summaries.find((s) => s.sensor.type === 'humidity') ?? null;
  const windSummary = summaries.find((s) => s.sensor.type === 'wind_speed') ?? null;
  const pressureSummary = summaries.find((s) => s.sensor.type === 'pressure') ?? null;
  const uvSummary = summaries.find((s) => s.sensor.type === 'uv_index') ?? null;
  const rainfallInstalled = summaries.some((s) => s.sensor.type === 'rainfall');

  const tempReading = tempSummary?.latestReading ?? null;
  const tempVal =
    tempReading && tempReading.value !== null ? tempReading.value : null;

  const hasValidTemp = tempVal !== null && tempReading !== null;
  const isInvalid = tempReading?.quality === 'invalid';
  const ageLabel = tempSummary ? formatAgeDuration(tempSummary.ageSeconds) : '—';

  const missingReason = !tempSummary
    ? 'Temperature sensor not installed'
    : !hasValidTemp
      ? getMissingValueReason(
          tempReading,
          tempSummary.freshness,
          tempSummary.device?.status,
        )
      : null;

  const observedWindSpeed =
    windSummary?.latestReading &&
    windSummary.latestReading.value !== null &&
    windSummary.latestReading.quality === 'valid'
      ? windSummary.latestReading.value
      : null;

  const humidityVal =
    humiditySummary?.latestReading && humiditySummary.latestReading.value !== null
      ? humiditySummary.latestReading.value
      : null;

  const pressureVal =
    pressureSummary?.latestReading && pressureSummary.latestReading.value !== null
      ? pressureSummary.latestReading.value
      : null;

  const uvVal =
    uvSummary?.latestReading && uvSummary.latestReading.value !== null
      ? uvSummary.latestReading.value
      : null;

  return (
    <section
      aria-label="Current Campus Temperature Hero"
      className="relative overflow-hidden rounded-3xl border border-sky-100 bg-white shadow-[0_10px_32px_rgba(14,116,144,0.08)] transition-all"
    >
      {/* Local sensor-selected weather visual + animated weather effects */}
      <div className="relative h-36 w-full overflow-hidden bg-slate-100 transition-colors duration-700 lg:h-48">
        {weatherEffect.kind !== 'unavailable' && weatherVisual.imagePath ? (
          <img
            src={weatherVisual.imagePath}
            alt={weatherVisual.altText}
            className="h-full w-full object-cover object-center transition-opacity duration-700"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 via-slate-50 to-slate-100">
            <Thermometer className="h-10 w-10 text-slate-300" aria-hidden="true" />
          </div>
        )}

        <WeatherEffectsLayer effect={weatherEffect} variant="hero" />

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-slate-900/10 via-transparent to-white"
        />

        <div className="absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-2 p-3.5 lg:p-4">
          {tempSummary ? (
            <FreshnessBadge
              status={tempSummary.freshness}
              ageLabel={tempSummary.freshness === 'stale' ? ageLabel : undefined}
            />
          ) : (
            <FreshnessBadge status="no_data" />
          )}
        </div>
      </div>

      {/* Main Weather Overview (Left) + Integrated Hourly Graph (Right) */}
      <div className="relative -mt-4 rounded-t-3xl bg-white/95 px-4 pt-3 pb-4 backdrop-blur-xs sm:px-5 lg:px-6 lg:pb-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center lg:gap-5">
          {/* Left Side: Current Temperature, Condition, Humidity, Rainfall, Wind & Supported Sensors */}
          <div className="min-w-0 lg:col-span-5">
            <div className="flex flex-wrap items-end justify-between gap-2.5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-sky-100 bg-[#f4f8ff]">
                  <ConditionIcon
                    visualKind={weatherVisual.kind}
                    effectKind={weatherEffect.kind}
                  />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {tempSummary?.sensor.name ?? 'Ambient Temperature'}
                  </p>
                  <div className="mt-0.5 flex items-baseline gap-1.5">
                    {hasValidTemp ? (
                      <>
                        <span
                          className={`tabular-nums text-5xl font-extrabold tracking-tight leading-none lg:text-6xl ${
                            isInvalid ? 'text-rose-700' : 'text-slate-900'
                          }`}
                        >
                          {tempVal}
                        </span>
                        <span className="text-xl font-semibold text-slate-500">
                          {tempReading.unit}
                        </span>
                      </>
                    ) : (
                      <div className="flex items-baseline gap-2">
                        <span className="tabular-nums text-4xl font-semibold leading-none text-slate-400">
                          —
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          {missingReason}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <span className="rounded-full border border-sky-100 bg-[#f4f8ff] px-2.5 py-1 text-[11px] font-medium text-sky-900">
                {weatherVisual.label}
              </span>
            </div>

            {tempReading && tempReading.quality !== 'valid' && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <QualityBadge quality={tempReading.quality} />
                {tempReading.validationIssue && (
                  <span className="text-[11px] text-rose-700">
                    {tempReading.validationIssue}
                  </span>
                )}
              </div>
            )}

            {/* Intelligent Rain Detection + Wind Status Pills */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <RainDetectionPill rainDetection={rainDetection} />
              {observedWindSpeed !== null && (
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-100 bg-[#f4f8ff] px-2.5 py-1 text-[11px] font-medium text-slate-700 tabular-nums">
                  <Wind className="h-3 w-3 text-sky-600" aria-hidden="true" />
                  {observedWindSpeed} km/h
                </span>
              )}
            </div>

            {/* Supported Sensor Overview Stats */}
            {(humiditySummary || rainfallInstalled || windSummary || pressureSummary || uvSummary) && (
              <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 rounded-2xl border border-sky-100 bg-[#f6faff] px-3 py-2.5">
                {humiditySummary && (
                  <div className="flex items-center gap-2 min-w-0">
                    <Droplets className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium text-slate-500">Humidity</p>
                      <p className="truncate text-xs font-semibold text-slate-900 tabular-nums">
                        {humidityVal !== null
                          ? `${humidityVal}${humiditySummary.sensor.unit}`
                          : '—'}
                      </p>
                    </div>
                  </div>
                )}

                {rainfallInstalled && (
                  <div className="flex items-center gap-2 min-w-0">
                    <CloudRain className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium text-slate-500">Rainfall</p>
                      <p className="truncate text-xs font-semibold text-slate-900 tabular-nums">
                        {rainDetection.status === 'rain_detected'
                          ? `${rainDetection.rateMmPerH} mm/h`
                          : rainDetection.status === 'no_rain'
                            ? 'No rain'
                            : 'Unavailable'}
                      </p>
                    </div>
                  </div>
                )}

                {windSummary && (
                  <div className="flex items-center gap-2 min-w-0">
                    <Wind className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium text-slate-500">Wind</p>
                      <p className="truncate text-xs font-semibold text-slate-900 tabular-nums">
                        {windSummary.latestReading?.value !== null &&
                        windSummary.latestReading?.value !== undefined
                          ? `${windSummary.latestReading.value} ${windSummary.sensor.unit}`
                          : '—'}
                      </p>
                    </div>
                  </div>
                )}

                {pressureSummary && (
                  <div className="flex items-center gap-2 min-w-0">
                    <Gauge className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium text-slate-500">Pressure</p>
                      <p className="truncate text-xs font-semibold text-slate-900 tabular-nums">
                        {pressureVal !== null
                          ? `${pressureVal} ${pressureSummary.sensor.unit}`
                          : '—'}
                      </p>
                    </div>
                  </div>
                )}

                {uvSummary && (
                  <div className="flex items-center gap-2 min-w-0">
                    <Sun className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-medium text-slate-500">UV Index</p>
                      <p className="truncate text-xs font-semibold text-slate-900 tabular-nums">
                        {uvVal !== null ? `${uvVal} ${uvSummary.sensor.unit}` : '—'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Side: Vertically Centered Compact Tabs & Hourly Graph */}
          <div className="min-w-0 lg:col-span-7 lg:flex lg:items-center">
            <HourlyTabsGraph
              summaries={summaries}
              hourlySeries={hourlySeries}
              rainDetection={rainDetection}
              timezone={timezone}
            />
          </div>
        </div>

        {/* Observed Daily Weather Summary Strip Inside Main Box */}
        <DailySummaryStrip
          dailySeries={dailySeries}
          timezone={timezone}
          referenceNowMs={referenceNowMs}
        />

        {/* Timestamp footer */}
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>
              Measured:{' '}
              <strong className="font-medium text-slate-700">
                {tempReading?.measuredAt ? ageLabel : '—'}
              </strong>
            </span>
          </span>
          <span className="tabular-nums">
            {formatAbsoluteTimestamp(tempReading?.measuredAt, timezone)}
          </span>
        </div>
      </div>
    </section>
  );
}
