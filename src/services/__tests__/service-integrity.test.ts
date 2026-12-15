import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getWeatherConfig } from '@/config/weather-config';
import { BackendNotConfiguredError, createWeatherDataSource } from '@/services/weather-service';

function collectTsFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe('service integrity & acceptance criteria', () => {
  it('defaults to live mode and rejects requests with BackendNotConfiguredError when no API URL is set', async () => {
    const origMode = process.env.NEXT_PUBLIC_DATA_MODE;
    const origBase = process.env.NEXT_PUBLIC_API_BASE_URL;
    delete process.env.NEXT_PUBLIC_DATA_MODE;
    delete process.env.NEXT_PUBLIC_API_BASE_URL;

    try {
      const cfg = getWeatherConfig();
      expect(cfg.dataMode).toBe('live');

      const ds = createWeatherDataSource(cfg);
      expect(ds.mode).toBe('live');
      expect(ds.isConfigured()).toBe(false);
      await expect(ds.getSnapshot()).rejects.toBeInstanceOf(BackendNotConfiguredError);
    } finally {
      if (origMode !== undefined) process.env.NEXT_PUBLIC_DATA_MODE = origMode;
      if (origBase !== undefined) process.env.NEXT_PUBLIC_API_BASE_URL = origBase;
    }
  });

  it('produces deterministic demo fixtures and supports partial/single/empty sensor subsets', async () => {
    const cfg = { ...getWeatherConfig(), dataMode: 'demo' as const };
    const ds1 = createWeatherDataSource(cfg);
    const ds2 = createWeatherDataSource(cfg);

    const snap1 = await ds1.getSnapshot('main-block');
    const snap2 = await ds2.getSnapshot('main-block');
    expect(snap1).toEqual(snap2);

    ds1.setDemoScenario?.('single_sensor');
    const single = await ds1.getSnapshot();
    expect(single.sensors.filter((s) => s.installed)).toHaveLength(1);

    ds1.setDemoScenario?.('partial_sensors');
    const partial = await ds1.getSnapshot();
    expect(partial.sensors.filter((s) => s.installed)).toHaveLength(3);

    ds1.setDemoScenario?.('empty');
    const empty = await ds1.getSnapshot();
    expect(empty.sensors).toHaveLength(0);
  });

  it('contains zero Math.random() calls in src/', () => {
    const files = collectTsFiles(path.resolve(process.cwd(), 'src'));
    for (const file of files) {
      if (file.endsWith('service-integrity.test.ts')) continue;
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toContain('Math.random');
    }
  });

  it('enforces UI import boundary: no fetch(), endpoint paths, or non-service imports in components/app', () => {
    const uiFiles = [
      ...collectTsFiles(path.resolve(process.cwd(), 'src/components')),
      ...collectTsFiles(path.resolve(process.cwd(), 'src/app')),
    ];

    const forbiddenImports = [
      '@/config/',
      '@/services/demo-adapter',
      '@/services/http-adapter',
      '@/services/demo-fixtures',
      '@/services/mapper',
      '@/services/validation',
      '@/services/freshness',
      '@/services/aggregation',
    ];

    for (const file of uiFiles) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toMatch(/\bfetch\s*\(/);
      expect(content).not.toContain('/api/v1');
      for (const bad of forbiddenImports) {
        expect(content).not.toContain(bad);
      }
    }
  });

  it('stores all local weather visual assets in public/images/', () => {
    const publicImages = path.resolve(process.cwd(), 'public/images');
    for (const filename of [
      'clear-sunny.jpg',
      'cloudy.jpg',
      'rainy.jpg',
      'heavy-rain.jpg',
      'temp-below-15.jpg',
      'temp-15-25.jpg',
      'temp-26-35.jpg',
      'temp-above-35.jpg',
    ]) {
      const full = path.join(publicImages, filename);
      expect(fs.existsSync(full), `Missing asset ${full}`).toBe(true);
    }
  });

  it('validates NEXT_PUBLIC_RAINFALL_DASHBOARD_URL safely (accepts http/https, rejects blank/invalid/unsafe)', () => {
    const prev = process.env.NEXT_PUBLIC_RAINFALL_DASHBOARD_URL;
    try {
      delete process.env.NEXT_PUBLIC_RAINFALL_DASHBOARD_URL;
      expect(getWeatherConfig().rainfallDashboardUrl).toBeNull();

      process.env.NEXT_PUBLIC_RAINFALL_DASHBOARD_URL = '   ';
      expect(getWeatherConfig().rainfallDashboardUrl).toBeNull();

      process.env.NEXT_PUBLIC_RAINFALL_DASHBOARD_URL = 'not-a-valid-url';
      expect(getWeatherConfig().rainfallDashboardUrl).toBeNull();

      process.env.NEXT_PUBLIC_RAINFALL_DASHBOARD_URL = 'javascript:alert(1)';
      expect(getWeatherConfig().rainfallDashboardUrl).toBeNull();

      process.env.NEXT_PUBLIC_RAINFALL_DASHBOARD_URL = 'https://rainfall.college.edu/dashboard';
      expect(getWeatherConfig().rainfallDashboardUrl).toBe('https://rainfall.college.edu/dashboard');
    } finally {
      if (prev === undefined) {
        delete process.env.NEXT_PUBLIC_RAINFALL_DASHBOARD_URL;
      } else {
        process.env.NEXT_PUBLIC_RAINFALL_DASHBOARD_URL = prev;
      }
    }
  });
});
