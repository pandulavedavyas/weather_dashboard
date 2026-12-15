'use client';

import React from 'react';
import { BarChart3, CloudRain, Cpu, Home } from 'lucide-react';

export type MobileTabId = 'home' | 'analytics' | 'rainfall' | 'sensors';

const NAV_ITEMS: Array<{
  id: MobileTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'rainfall', label: 'Rainfall', icon: CloudRain },
  { id: 'sensors', label: 'Sensors', icon: Cpu },
];

export function MobileBottomNav({
  activeTab,
  onSelectTab,
}: {
  activeTab: MobileTabId;
  onSelectTab: (tab: MobileTabId) => void;
}) {
  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[430px] border-t border-sky-100 bg-white/95 px-2 py-1.5 backdrop-blur-md shadow-[0_-6px_24px_rgba(15,23,42,0.06)] md:hidden"
    >
      <div className="grid grid-cols-4 gap-1">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={active ? 'page' : undefined}
              className={`interactive-control flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-1.5 text-[11px] font-medium ${
                active
                  ? 'bg-sky-50 text-sky-800'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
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
      </div>
    </nav>
  );
}
