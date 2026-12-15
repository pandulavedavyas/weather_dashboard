'use client';

import React from 'react';
import { FlaskConical } from 'lucide-react';
import type { DemoScenario } from '@/services/weather-service';

const SCENARIO_LABELS: Record<DemoScenario, string> = {
  normal: 'Sunny / Dry Now',
  light_rain: 'Light Rain',
  rain_active: 'Moderate Rain',
  heavy_rain: 'Heavy Rain',
  snow: 'Snowfall',
  stale: 'Stale + Invalid UV',
  partial_offline: 'Partial Offline',
  counter_reset_gaps: 'Counter Reset',
  partial_sensors: 'Partial Sensors',
  single_sensor: 'Single Sensor',
  backend_unreachable: 'Backend Down',
  empty: 'Empty',
  error: 'Error',
  loading: 'Loading',
};

export function DemoBanner({
  scenario,
}: {
  scenario: DemoScenario;
  onScenarioChange?: (scenario: DemoScenario) => void;
}) {
  return (
    <div
      role="region"
      aria-label="Demo Data Mode Notice"
      className="border-b border-amber-200/90 bg-amber-50/95 px-4 py-2 backdrop-blur"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-950 uppercase">
            <FlaskConical className="h-3 w-3" aria-hidden="true" />
            DEMO DATA
          </span>
          <span className="truncate text-[11px] font-medium text-amber-900">
            Seeded fixtures · Not live ESP32
          </span>
        </div>
        <span className="shrink-0 rounded-full border border-amber-200 bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
          {SCENARIO_LABELS[scenario]}
        </span>
      </div>
    </div>
  );
}
