'use client';

import React from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type { WindRoseBin } from '@/services/weather-service';

export function WindRoseChart({
  bins,
  isDemo,
}: {
  bins: WindRoseBin[];
  isDemo: boolean;
}) {
  const hasSamples = bins.some((b) => b.count > 0);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              16-Point Wind Rose
            </h3>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Directional frequency (% of valid samples)
          </p>
        </div>
      </div>

      {!hasSamples ? (
        <div className="flex h-64 items-center justify-center text-xs text-slate-500">
          No valid wind direction samples in selected range.
        </div>
      ) : (
        <div className="mt-3 h-64 w-full" role="img" aria-label="16-point compass wind rose chart">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={bins} outerRadius="74%">
              <PolarGrid stroke="#e2e8f0" />
              <PolarAngleAxis
                dataKey="compass"
                tick={{ fill: '#475569', fontSize: 11, fontFamily: 'var(--font-plus-jakarta), sans-serif' }}
              />
              <PolarRadiusAxis
                angle={90}
                tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'var(--font-plus-jakarta), sans-serif' }}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                formatter={(value, _name, item) => [
                  `${value}% (${item.payload.count} samples)`,
                  'Frequency',
                ]}
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  fontSize: '12px',
                  fontFamily: 'var(--font-plus-jakarta), sans-serif',
                  boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                }}
              />
              <Radar
                name="Wind Direction"
                dataKey="percentage"
                stroke="#0f172a"
                fill="#0f172a"
                fillOpacity={0.14}
                strokeWidth={1.75}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
