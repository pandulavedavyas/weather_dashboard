'use client';

import React from 'react';
import { AlertCircle, Database, RefreshCw, ServerOff } from 'lucide-react';

export function BackendNotConfiguredView({ timezone }: { timezone: string }) {
  return (
    <div className="rounded-3xl border border-sky-100 bg-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
      <div className="flex flex-col items-start gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-sky-100 bg-[#f4f8ff] text-slate-700">
          <ServerOff className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
            Live Mode · Unconfigured
          </span>
          <h2 className="mt-2 text-base font-bold text-slate-900">
            Backend not configured
          </h2>
        </div>
        <p className="text-xs leading-relaxed text-slate-600">
          Running in <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-800">live</code> mode without{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-800">NEXT_PUBLIC_API_BASE_URL</code>. Live mode never falls back to demo data.
        </p>
        <div className="w-full rounded-2xl border border-sky-100 bg-[#f6faff] p-3.5 text-[11px] text-slate-700">
          <p className="font-semibold text-slate-900">Configuration options:</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            <li>
              Live API: set <code className="font-medium">NEXT_PUBLIC_API_BASE_URL</code> in <code className="font-medium">.env.local</code>.
            </li>
            <li>
              Demo mode: set <code className="font-medium">NEXT_PUBLIC_DATA_MODE=demo</code> in <code className="font-medium">.env.local</code>.
            </li>
            <li>
              Timezone: <code className="font-medium">{timezone}</code>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export function EmptyTelemetryView({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="rounded-3xl border border-sky-100 bg-white p-7 text-center shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-sky-100 bg-[#f4f8ff] text-sky-700">
        <Database className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-base font-semibold text-slate-900">
        No installed sensors registered
      </h2>
      <p className="mt-1.5 text-xs text-slate-600">
        The sensor registry returned zero installed physical sensors for this station.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="interactive-control mt-5 inline-flex items-center gap-2 rounded-2xl border border-sky-200 bg-[#f4f8ff] px-4 py-2.5 text-xs font-semibold text-sky-900 hover:bg-sky-100"
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        Refresh registry
      </button>
    </div>
  );
}

export function ErrorTelemetryView({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-3xl border border-rose-200 bg-white p-6 shadow-[0_8px_24px_rgba(15,23,42,0.05)]"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-700">
          <AlertCircle className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Unable to load telemetry
          </h2>
          <p className="mt-1 text-xs text-slate-600">{message}</p>
          <button
            type="button"
            onClick={onRetry}
            className="interactive-control mt-4 inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      </div>
    </div>
  );
}
