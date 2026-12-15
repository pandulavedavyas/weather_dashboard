'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  BarChart3,
  CloudRain,
  CloudSun,
  LayoutDashboard,
} from 'lucide-react';

export type DashboardSectionId = 'home' | 'analytics' | 'rainfall';

const SECTION_NAV_ITEMS: Array<{
  id: DashboardSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Overview', icon: LayoutDashboard },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'rainfall', label: 'Rainfall', icon: CloudRain },
];

export function BottomNavbar({
  activeTab,
  onSelectTab,
  isForecastRoute = false,
}: {
  activeTab: DashboardSectionId;
  onSelectTab?: (tab: DashboardSectionId) => void;
  isForecastRoute?: boolean;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 w-full border-t border-sky-100 bg-white/95 backdrop-blur-md shadow-[0_-6px_24px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom,0px)]">
      {/* Tablet & Desktop Horizontal Bottom Bar (md+) */}
      <nav
        aria-label="Primary dashboard navigation"
        className="mx-auto hidden max-w-xl grid-cols-4 gap-2 px-4 py-2 md:grid"
      >
        {SECTION_NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = !isForecastRoute && activeTab === id;
          const content = (
            <>
              {active && (
                <motion.span
                  layoutId="bottom-navbar-active-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute inset-0 rounded-2xl border border-sky-200/70 bg-sky-50"
                  aria-hidden="true"
                />
              )}
              <Icon
                className={`relative z-10 h-4 w-4 shrink-0 transition-colors duration-200 ${
                  active ? 'text-[#0284c7]' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span className="relative z-10 whitespace-nowrap">{label}</span>
            </>
          );

          if (isForecastRoute) {
            return (
              <Link
                key={id}
                href="/"
                className="interactive-control relative inline-flex min-h-[40px] items-center justify-center gap-2 rounded-2xl px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                {content}
              </Link>
            );
          }

          return (
            <motion.button
              key={id}
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              onClick={() => onSelectTab?.(id)}
              aria-current={active ? 'page' : undefined}
              className={`relative inline-flex min-h-[40px] items-center justify-center gap-2 rounded-2xl px-3 py-2 text-xs transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284c7] ${
                active
                  ? 'font-semibold text-[#0284c7]'
                  : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {content}
            </motion.button>
          );
        })}

        <Link
          href="/forecast"
          aria-current={isForecastRoute ? 'page' : undefined}
          className={`interactive-control relative inline-flex min-h-[40px] items-center justify-center gap-2 rounded-2xl px-3 py-2 text-xs ${
            isForecastRoute
              ? 'border border-sky-200/70 bg-sky-50 font-semibold text-[#0284c7]'
              : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <CloudSun
            className={`h-4 w-4 shrink-0 ${
              isForecastRoute ? 'text-[#0284c7]' : 'text-slate-400'
            }`}
            aria-hidden="true"
          />
          <span className="whitespace-nowrap">Forecast</span>
        </Link>
      </nav>

      {/* Mobile Compact Bottom Bar (< md, 4 evenly distributed items) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="mx-auto grid max-w-md grid-cols-4 gap-1 px-2 py-1.5 md:hidden"
      >
        {SECTION_NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = !isForecastRoute && activeTab === id;
          if (isForecastRoute) {
            return (
              <Link
                key={id}
                href="/"
                className="interactive-control flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-[11px] font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              >
                <Icon className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </Link>
            );
          }

          return (
            <motion.button
              key={id}
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              onClick={() => onSelectTab?.(id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-[11px] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284c7] ${
                active
                  ? 'bg-sky-50 font-semibold text-[#0284c7]'
                  : 'font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon
                className={`h-4 w-4 ${active ? 'text-[#0284c7]' : 'text-slate-400'}`}
                aria-hidden="true"
              />
              <span className="truncate">{label}</span>
            </motion.button>
          );
        })}

        <Link
          href="/forecast"
          aria-current={isForecastRoute ? 'page' : undefined}
          className={`interactive-control flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-[11px] ${
            isForecastRoute
              ? 'bg-sky-50 font-semibold text-[#0284c7]'
              : 'font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <CloudSun
            className={`h-4 w-4 ${isForecastRoute ? 'text-[#0284c7]' : 'text-slate-400'}`}
            aria-hidden="true"
          />
          <span className="truncate">Forecast</span>
        </Link>
      </nav>
    </div>
  );
}
