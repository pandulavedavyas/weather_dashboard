'use client';

import React from 'react';
import { Battery, Cpu, Radio } from 'lucide-react';
import {
  formatAbsoluteTimestamp,
  formatAgeDuration,
  getMissingValueReason,
  type SensorHealthSummary,
} from '@/services/weather-service';
import {
  DeviceStatusBadge,
  FreshnessBadge,
  QualityBadge,
} from '@/components/ui/status-badge';

export function SensorHealthTable({
  summaries,
  timezone,
  isDemo,
}: {
  summaries: SensorHealthSummary[];
  timezone: string;
  isDemo: boolean;
}) {
  return (
    <section
      aria-label="Sensor Health and Device Diagnostics"
      className="space-y-3"
    >
      <div className="rounded-3xl border border-sky-100 bg-white p-4 shadow-[0_6px_22px_rgba(14,116,144,0.05)]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Sensors &amp; ESP32 Nodes
            </h2>
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            {summaries.length} installed
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          Stale &gt; 2× interval · Offline &gt; 5× interval · Uptime = 24h rx/expected.
        </p>
      </div>

      {summaries.length === 0 ? (
        <div className="rounded-3xl border border-sky-100 bg-white p-6 text-center text-xs text-slate-500">
          No installed sensors to inspect.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {summaries.map((item) => {
            const {
              sensor,
              device,
              freshness,
              ageSeconds,
              lastCommunicationAt,
              latestReading,
              uptime24hPct,
              received24hCount,
              expected24hCount,
            } = item;

            const hasValue = latestReading !== null && latestReading.value !== null;

            return (
              <article
                key={sensor.sensorId}
                className="rounded-3xl border border-sky-100 bg-white p-4 shadow-[0_4px_18px_rgba(15,23,42,0.04)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-slate-900">
                      {sensor.name}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {sensor.sensorId} · every {sensor.expectedIntervalSec}s
                    </p>
                  </div>
                  <FreshnessBadge
                    status={freshness}
                    ageLabel={
                      freshness === 'stale' ? formatAgeDuration(ageSeconds) : undefined
                    }
                  />
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-2xl border border-sky-100/80 bg-[#f6faff] p-3 text-xs">
                  <div>
                    <span className="text-[10px] font-medium text-slate-500 uppercase">
                      Latest Value
                    </span>
                    <div className="mt-0.5">
                      {hasValue ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="tabular-nums text-sm font-bold text-slate-900">
                            {latestReading.value} {latestReading.unit}
                          </span>
                          <QualityBadge quality={latestReading.quality} />
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-500">
                          <span className="font-semibold text-slate-400">—</span>{' '}
                          ({getMissingValueReason(latestReading, freshness, device?.status)})
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] font-medium text-slate-500 uppercase">
                      24h Uptime
                    </span>
                    <div className="mt-0.5 tabular-nums">
                      {uptime24hPct !== null ? (
                        <>
                          <span className="text-sm font-bold text-slate-900">
                            {uptime24hPct}%
                          </span>
                          <span className="ml-1 text-[10px] text-slate-500">
                            ({received24hCount}/{expected24hCount})
                          </span>
                        </>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Parent ESP32 Node & Optional Diagnostics */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex min-w-0 items-center gap-1.5 text-slate-700">
                    <Cpu className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
                    <span className="truncate font-medium">
                      {device?.name ?? sensor.deviceId}
                    </span>
                  </div>
                  {device && <DeviceStatusBadge status={device.status} />}
                </div>

                {(device?.rssiDbm !== undefined ||
                  device?.batteryPct !== undefined ||
                  device?.firmware) && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-600">
                    {device?.rssiDbm !== undefined && (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 tabular-nums">
                        <Radio className="h-3 w-3 text-slate-400" aria-hidden="true" />
                        {device.rssiDbm} dBm
                      </span>
                    )}
                    {device?.batteryPct !== undefined && (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 tabular-nums">
                        <Battery className="h-3 w-3 text-slate-400" aria-hidden="true" />
                        {device.batteryPct}%
                      </span>
                    )}
                    {device?.firmware && (
                      <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium">
                        {device.firmware}
                      </span>
                    )}
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[10px] text-slate-500">
                  <span>
                    Last comm:{' '}
                    <strong className="font-medium text-slate-700">
                      {formatAgeDuration(ageSeconds)}
                    </strong>
                  </span>
                  <span className="tabular-nums">
                    {formatAbsoluteTimestamp(lastCommunicationAt, timezone)}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
