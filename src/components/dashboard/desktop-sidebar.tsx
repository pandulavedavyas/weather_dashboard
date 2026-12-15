'use client';

import React from 'react';
import Link from 'next/link';
import {
  BarChart3,
  CloudRain,
  CloudSun,
  Cpu,
  LayoutDashboard,
  RadioTower,
  Sparkles,
} from 'lucide-react';
import type { BackendConnectionStatus, Device } from '@/services/weather-service';
import { BackendConnectionBadge } from '@/components/ui/status-badge';

export type DashboardSectionId =
  | 'home'
  | 'analytics'
  | 'rainfall'
  | 'sensors'
  | 'prediction';

const DESKTOP_NAV: Array<{
  id: DashboardSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Overview', icon: LayoutDashboard },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'rainfall', label: 'Rainfall', icon: CloudRain },
  { id: 'sensors', label: 'Sensors', icon: Cpu },
  { id: 'prediction', label: 'Rain Prediction', icon: Sparkles },
];

export function DesktopSidebar({
  activeTab,
  onSelectTab,
  connectionStatus,
  devices,
}: {
  activeTab: DashboardSectionId;
  onSelectTab: (tab: DashboardSectionId) => void;
  connectionStatus: BackendConnectionStatus;
  devices: Device[];
}) {
  const onlineDevices = devices.filter((d) => d.status === 'online').length;

  return (
    <aside
      aria-label="Desktop Navigation Sidebar"
      className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between border-r border-sky-100 bg-white px-4 py-6"
    >
      <div>
        <Link href="/" className="flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-sky-200 bg-[#f4f8ff] text-sky-700 shadow-2xs">
            <RadioTower className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-slate-900">
              Campus Weather
            </div>
            <div className="text-[11px] text-slate-500">
              College IoT Telemetry
            </div>
          </div>
        </Link>

        <nav className="mt-7 space-y-1" aria-label="Primary sections">
          {DESKTOP_NAV.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                  active
                    ? 'bg-sky-50 text-sky-900 shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? 'text-sky-700' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}

          <Link
            href="/forecast"
            className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-xs font-medium text-slate-500 transition hover:bg-slate-50 hover:text-slate-900"
          >
            <CloudSun className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <span>Forecast Module</span>
          </Link>
        </nav>
      </div>

      <div className="space-y-3 rounded-2xl border border-sky-100 bg-[#f7faff] p-3.5">
        <div className="text-[11px] font-semibold text-slate-800">
          Telemetry Link
        </div>
        <BackendConnectionBadge status={connectionStatus} />
        <div className="border-t border-sky-100 pt-2 text-[11px] text-slate-600">
          ESP32 Nodes:{' '}
          <strong className="font-semibold text-slate-900">
            {onlineDevices}/{devices.length} online
          </strong>
        </div>
      </div>
    </aside>
  );
}
