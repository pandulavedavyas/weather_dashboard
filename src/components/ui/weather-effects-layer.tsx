'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { WeatherEffectState } from '@/services/weather-service';

interface Particle {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  speed: number;
  length: number;
  radius: number;
  swayPhase: number;
  swayAmp: number;
  opacity: number;
}

/**
 * Deterministic fractional generator in [0, 1).
 * Uses pure sinusoidal hashing to produce natural non-repeating particle layouts.
 */
function deterministicUnit(index: number, salt: number): number {
  const raw = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return raw - Math.floor(raw);
}

function createParticles(
  kind: WeatherEffectState['kind'],
  count: number,
): Particle[] {
  const list: Particle[] = [];
  for (let i = 0; i < count; i++) {
    const x = deterministicUnit(i, 1);
    const y = deterministicUnit(i, 2);
    const v = deterministicUnit(i, 3);
    const s = deterministicUnit(i, 4);

    if (kind === 'snow') {
      list.push({
        x,
        y,
        speed: 0.08 + v * 0.11, // normalized height/sec
        length: 0,
        radius: 1.6 + s * 2.4,
        swayPhase: deterministicUnit(i, 5) * Math.PI * 2,
        swayAmp: 0.008 + deterministicUnit(i, 6) * 0.015,
        opacity: 0.45 + v * 0.45,
      });
    } else if (kind === 'heavy_rain') {
      list.push({
        x,
        y,
        speed: 1.45 + v * 0.65,
        length: 16 + s * 12,
        radius: 1.3,
        swayPhase: 0,
        swayAmp: 0,
        opacity: 0.38 + v * 0.4,
      });
    } else if (kind === 'moderate_rain') {
      list.push({
        x,
        y,
        speed: 1.0 + v * 0.4,
        length: 12 + s * 9,
        radius: 1.15,
        swayPhase: 0,
        swayAmp: 0,
        opacity: 0.32 + v * 0.35,
      });
    } else {
      // light_rain
      list.push({
        x,
        y,
        speed: 0.62 + v * 0.25,
        length: 9 + s * 6,
        radius: 1.0,
        swayPhase: 0,
        swayAmp: 0,
        opacity: 0.28 + v * 0.28,
      });
    }
  }
  return list;
}

export function WeatherEffectsLayer({
  effect,
  variant = 'hero',
}: {
  effect: WeatherEffectState;
  variant?: 'hero' | 'ambient';
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const hasParticles =
    effect.kind === 'light_rain' ||
    effect.kind === 'moderate_rain' ||
    effect.kind === 'heavy_rain' ||
    effect.kind === 'snow';

  const particleCount =
    effect.kind === 'snow'
      ? variant === 'ambient'
        ? 30
        : 44
      : variant === 'ambient'
        ? Math.round(effect.rainParticleCount * 0.55)
        : effect.rainParticleCount;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // If no rain/snow particles or unavailable, clear canvas immediately and skip RAF loop
    if (!hasParticles || particleCount <= 0) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const particles = createParticles(effect.kind, particleCount);
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId: number | null = null;
    let lastTime = performance.now();
    let elapsed = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => resize())
        : null;
    ro?.observe(canvas);

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      if (effect.kind === 'snow') {
        for (const p of particles) {
          if (!reducedMotion) {
            p.y = (p.y + p.speed * dt) % 1.05;
          }
          const swayOffset = reducedMotion
            ? 0
            : Math.sin(elapsed * 1.4 + p.swayPhase) * p.swayAmp;
          const px = ((p.x + swayOffset + 1) % 1) * width;
          const py = p.y * height;

          ctx.beginPath();
          ctx.arc(px, py, p.radius, 0, Math.PI * 2);
          ctx.fillStyle =
            variant === 'hero'
              ? `rgba(255, 255, 255, ${p.opacity})`
              : `rgba(148, 163, 184, ${p.opacity * 0.7})`;
          ctx.fill();
        }
      } else {
        // Rain particles (light, moderate, heavy)
        const angleDx =
          effect.kind === 'heavy_rain'
            ? -3.6
            : effect.kind === 'moderate_rain'
              ? -2.2
              : -1.4;
        ctx.lineCap = 'round';

        for (const p of particles) {
          if (!reducedMotion) {
            p.y = (p.y + p.speed * dt) % 1.08;
            p.x = (p.x - p.speed * dt * 0.08 + 1) % 1;
          }
          const px = p.x * width;
          const py = p.y * height;

          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + angleDx, py + p.length);
          ctx.strokeStyle =
            variant === 'hero'
              ? `rgba(14, 116, 144, ${p.opacity})`
              : `rgba(2, 132, 199, ${p.opacity * 0.55})`;
          ctx.lineWidth = p.radius;
          ctx.stroke();
        }
      }

      if (!reducedMotion && document.visibilityState !== 'hidden') {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const startOrRenderStatic = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTime = performance.now();
      if (reducedMotion) {
        drawFrame(lastTime);
      } else if (document.visibilityState !== 'hidden') {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    const onVisChange = () => {
      if (document.visibilityState === 'hidden') {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else {
        startOrRenderStatic();
      }
    };

    document.addEventListener('visibilitychange', onVisChange);
    startOrRenderStatic();

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      ro?.disconnect();
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [effect.kind, hasParticles, particleCount, reducedMotion, variant]);

  const showSunny = effect.kind === 'sunny';
  const showClouds = effect.kind === 'sunny' || effect.kind === 'cloudy';
  const isUnavailable = effect.kind === 'unavailable';

  return (
    <div
      aria-hidden="true"
      data-weather-effect={effect.kind}
      className={`pointer-events-none overflow-hidden transition-opacity duration-700 ease-in-out ${
        variant === 'ambient'
          ? 'fixed inset-0 z-0'
          : 'absolute inset-0 z-0'
      }`}
    >
      {/* Neutral tint when sensors are unavailable */}
      <div
        className={`absolute inset-0 bg-slate-100/75 transition-opacity duration-700 ${
          isUnavailable ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Subtle animated sunlight glow & ray sweep (Sunny) */}
      <div
        className={`absolute -top-12 -right-10 h-44 w-44 rounded-full bg-amber-200/45 blur-2xl transition-opacity duration-700 weather-sun-glow ${
          showSunny ? 'opacity-100' : 'opacity-0'
        } ${variant === 'ambient' ? 'lg:h-72 lg:w-72 opacity-50' : ''}`}
      />
      <div
        className={`absolute -top-6 right-4 h-24 w-24 rounded-full bg-amber-100/55 blur-xl transition-opacity duration-700 ${
          showSunny ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Moving translucent clouds (Sunny & Cloudy) */}
      <div
        className={`absolute top-4 left-4 h-10 w-32 rounded-full bg-white/60 blur-md transition-opacity duration-700 weather-cloud-slow ${
          showClouds ? 'opacity-90' : 'opacity-0'
        }`}
      />
      <div
        className={`absolute top-10 right-12 h-9 w-40 rounded-full bg-white/50 blur-md transition-opacity duration-700 weather-cloud-mid ${
          showClouds ? 'opacity-85' : 'opacity-0'
        }`}
      />
      {effect.kind === 'cloudy' && (
        <div className="weather-cloud-slow absolute top-7 left-1/3 h-12 w-44 rounded-full bg-slate-200/50 blur-lg transition-opacity duration-700" />
      )}

      {/* Lightweight Canvas for Rain (Light/Moderate/Heavy) and Snow */}
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${
          hasParticles ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
