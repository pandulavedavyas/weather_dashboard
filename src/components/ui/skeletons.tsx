'use client';

import React from 'react';

export function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading mobile weather telemetry">
      <div className="overflow-hidden rounded-3xl border border-sky-100 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
        <div className="h-32 w-full animate-pulse bg-sky-100/70" />
        <div className="space-y-3 p-5">
          <div className="h-12 w-32 animate-pulse rounded-xl bg-slate-200" />
          <div className="h-4 w-48 animate-pulse rounded bg-slate-100" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-sky-100 bg-white p-4 shadow-2xs"
          >
            <div className="h-7 w-7 animate-pulse rounded-xl bg-sky-50" />
            <div className="mt-3 h-3 w-16 animate-pulse rounded bg-slate-200" />
            <div className="mt-2 h-7 w-20 animate-pulse rounded bg-slate-200" />
          </div>
        ))}
      </div>

      <div className="rounded-3xl border border-sky-100 bg-white p-4">
        <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
        <div className="mt-3 h-40 w-full animate-pulse rounded-2xl bg-sky-50" />
      </div>
    </div>
  );
}
