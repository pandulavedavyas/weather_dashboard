'use client';

import React from 'react';
import { CloudLightning, Clock, Percent, Sparkles, Unplug } from 'lucide-react';
import {
  formatAbsoluteTimestamp,
  type RainPredictionState,
} from '@/services/weather-service';

export function RainPredictionCard({
  predictionState,
  timezone,
  isDemo,
}: {
  predictionState: RainPredictionState;
  timezone: string;
  isDemo: boolean;
}) {
  return (
    <section
      aria-label="Rainfall Prediction Module"
      className="rounded-3xl border border-dashed border-sky-200 bg-white p-5 shadow-[0_6px_22px_rgba(14,116,144,0.04)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-sky-100 bg-[#f4f8ff] text-sky-700">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Rain Prediction
            </h2>
            <p className="text-[11px] text-slate-500">
              Model forecast module · Separate from physical ESP32 measurements
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
            {predictionState.configured ? 'Model Connected' : 'Model Disconnected'}
          </span>
        </div>
      </div>

      {!predictionState.configured || predictionState.predictions.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-sky-100 bg-[#f7faff] p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-100 bg-white text-slate-500">
              <Unplug className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-900">
                {predictionState.message ||
                  'Rain prediction unavailable — prediction model not connected'}
              </p>
              <p className="text-[11px] leading-relaxed text-slate-600">
                Historical sensor readings are never presented as forecasts, and synthetic probabilities are never generated. Connect a validated meteorological or ML prediction endpoint to populate rain probability, expected volume (mm), time window, and confidence.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {predictionState.predictions.map((item, idx) => (
            <div
              key={`${item.timeWindowStart}-${idx}`}
              className="rounded-2xl border border-sky-100 bg-[#f7faff] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                  <Clock className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
                  <span>
                    {formatAbsoluteTimestamp(item.timeWindowStart, timezone)} &rarr;{' '}
                    {formatAbsoluteTimestamp(item.timeWindowEnd, timezone)}
                  </span>
                </span>
                {item.modelName && (
                  <span className="rounded-md border border-sky-200 bg-white px-2 py-0.5 text-[10px] font-medium text-sky-800">
                    {item.modelName}
                  </span>
                )}
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div className="rounded-xl bg-white p-2.5 border border-sky-100">
                  <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                    <Percent className="h-3 w-3" aria-hidden="true" />
                    Probability
                  </span>
                  <div className="mt-0.5 text-base font-semibold text-slate-900">
                    {item.rainProbabilityPct !== null ? `${item.rainProbabilityPct}%` : '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-white p-2.5 border border-sky-100">
                  <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                    <CloudLightning className="h-3 w-3" aria-hidden="true" />
                    Expected
                  </span>
                  <div className="mt-0.5 text-base font-semibold text-slate-900">
                    {item.expectedRainfallMm !== null ? `${item.expectedRainfallMm} mm` : '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-white p-2.5 border border-sky-100">
                  <span className="text-[10px] text-slate-500">Confidence</span>
                  <div className="mt-0.5 text-base font-semibold text-slate-900">
                    {item.confidencePct !== undefined && item.confidencePct !== null
                      ? `${item.confidencePct}%`
                      : '—'}
                  </div>
                </div>
              </div>

              <div className="mt-2.5 text-[10px] text-slate-500 tabular-nums">
                Generated: {formatAbsoluteTimestamp(item.generatedAt, timezone)}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
