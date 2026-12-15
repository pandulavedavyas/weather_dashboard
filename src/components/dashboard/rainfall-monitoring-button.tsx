'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpRight, CloudRain, Info } from 'lucide-react';

export function RainfallMonitoringButton({
  url,
}: {
  url: string | null;
}) {
  const [showUnconfiguredNotice, setShowUnconfiguredNotice] = useState(false);

  const sharedClassName =
    'inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center sm:justify-start gap-2.5 rounded-2xl bg-[#0284c7] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-[0_6px_18px_rgba(2,132,199,0.22)] transition-[background-color,box-shadow] duration-200 ease-out hover:bg-[#0369a1] hover:shadow-[0_8px_22px_rgba(2,132,199,0.3)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284c7]';

  return (
    <div className="mb-4 flex flex-col items-start gap-2 lg:mb-5">
      {url ? (
        <motion.a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          whileTap={{ scale: 0.96 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className={sharedClassName}
          aria-label="Open external Rainfall Monitoring Dashboard in a new tab"
        >
          <CloudRain className="h-4 w-4 shrink-0 text-white" aria-hidden="true" />
          <span>Rainfall Monitoring</span>
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-sky-100" aria-hidden="true" />
        </motion.a>
      ) : (
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          onClick={() => setShowUnconfiguredNotice((v) => !v)}
          aria-expanded={showUnconfiguredNotice}
          className={sharedClassName}
        >
          <CloudRain className="h-4 w-4 shrink-0 text-white" aria-hidden="true" />
          <span>Rainfall Monitoring</span>
          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-sky-100" aria-hidden="true" />
        </motion.button>
      )}

      <AnimatePresence>
        {!url && showUnconfiguredNotice && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            role="status"
            className="flex items-start gap-2 rounded-2xl border border-sky-200 bg-white/95 px-3.5 py-2.5 text-xs text-slate-700 shadow-2xs"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0284c7]" aria-hidden="true" />
            <div>
              <p className="font-semibold text-slate-900">
                Rainfall dashboard link is not configured yet.
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Set <code className="font-medium text-slate-700">NEXT_PUBLIC_RAINFALL_DASHBOARD_URL</code> in{' '}
                <code className="font-medium text-slate-700">.env.local</code> or your deployment environment variables.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
