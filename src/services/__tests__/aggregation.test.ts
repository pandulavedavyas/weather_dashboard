import { describe, expect, it } from 'vitest';
import {
  aggregateReadingsToHistory,
  computeCircularMeanDegrees,
  getLocalDateKey,
  getLocalMidnightUtcMs,
} from '@/services/aggregation';
import type { HistoryQuery, Sensor, SensorReading } from '@/types/weather';

describe('aggregation & timezone boundaries', () => {
  it('computes circular mean for wind direction across 0°/360° wrap-around', () => {
    const mean = computeCircularMeanDegrees([350, 10]);
    expect(mean === 0 || mean === 360).toBe(true);

    expect(computeCircularMeanDegrees([270, 270])).toBe(270);
    expect(computeCircularMeanDegrees([0, 180])).toBeNull();
    expect(computeCircularMeanDegrees([])).toBeNull();
  });

  it('uses configured timezone (Asia/Kolkata +05:30) for local midnight and date keys', () => {
    // 2026-12-11T19:00:00Z is 2026-12-12 00:30:00 IST
    const utcMs = Date.parse('2026-12-11T19:00:00.000Z');
    expect(getLocalDateKey(utcMs, 'Asia/Kolkata')).toBe('2026-12-12');
    expect(getLocalDateKey(utcMs, 'UTC')).toBe('2026-12-11');

    const istMidnightUtc = getLocalMidnightUtcMs(utcMs, 'Asia/Kolkata');
    expect(new Date(istMidnightUtc).toISOString()).toBe('2026-12-11T18:30:00.000Z');
  });

  it('excludes suspect/invalid readings from aggregates and leaves empty buckets null', () => {
    const sensor: Sensor = {
      sensorId: 'temp-01',
      deviceId: 'esp32-01',
      name: 'Temp',
      type: 'temperature',
      unit: '°C',
      installed: true,
      expectedIntervalSec: 60,
    };

    const readings: SensorReading[] = [
      {
        sensorId: 'temp-01',
        type: 'temperature',
        value: 20,
        unit: '°C',
        measuredAt: '2026-12-12T08:10:00.000Z',
        receivedAt: '2026-12-12T08:10:02.000Z',
        quality: 'valid',
        deviceStatus: 'online',
      },
      {
        sensorId: 'temp-01',
        type: 'temperature',
        value: 30,
        unit: '°C',
        measuredAt: '2026-12-12T08:20:00.000Z',
        receivedAt: '2026-12-12T08:20:02.000Z',
        quality: 'valid',
        deviceStatus: 'online',
      },
      {
        sensorId: 'temp-01',
        type: 'temperature',
        value: 999,
        unit: '°C',
        measuredAt: '2026-12-12T08:30:00.000Z',
        receivedAt: '2026-12-12T08:30:02.000Z',
        quality: 'invalid',
        deviceStatus: 'online',
      },
      // 09:00..10:00 has NO valid readings -> must stay null (not 0 or interpolated)
    ];

    const query: HistoryQuery = {
      preset: 'hourly',
      fromIso: '2026-12-12T08:00:00.000Z',
      toIso: '2026-12-12T10:00:00.000Z',
      granularity: '1h',
      timezone: 'Asia/Kolkata',
    };

    const series = aggregateReadingsToHistory(sensor, readings, query);
    expect(series.buckets).toHaveLength(2);
    expect(series.buckets[0].avg).toBe(25);
    expect(series.buckets[0].min).toBe(20);
    expect(series.buckets[0].max).toBe(30);
    expect(series.buckets[0].sampleCount).toBe(2);

    expect(series.buckets[1].avg).toBeNull();
    expect(series.buckets[1].min).toBeNull();
    expect(series.buckets[1].max).toBeNull();
    expect(series.buckets[1].sampleCount).toBe(0);
  });

  it('supports 24h, 7d, and 30d humidity trend queries with Asia/Kolkata timezone and gap preservation', async () => {
    const { getWeatherConfig } = await import('@/config/weather-config');
    const { DemoAdapter } = await import('@/services/demo-adapter');
    const { weatherService } = await import('@/services/weather-service');

    const cfg = { ...getWeatherConfig(), dataMode: 'demo' as const };
    const demo = new DemoAdapter(cfg);
    demo.setDemoScenario('normal');

    const q24 = weatherService.buildHumidityHistoryQuery({ preset: '24h', stationId: 'main-block' });
    const q7 = weatherService.buildHumidityHistoryQuery({ preset: '7d', stationId: 'main-block' });
    const q30 = weatherService.buildHumidityHistoryQuery({ preset: '30d', stationId: 'main-block' });

    const [s24, s7, s30] = await Promise.all([
      demo.getHistory(q24),
      demo.getHistory(q7),
      demo.getHistory(q30),
    ]);

    expect(s24).toHaveLength(1);
    expect(s24[0].type).toBe('humidity');
    expect(s24[0].unit).toBe('%');
    expect(s24[0].buckets.length).toBeGreaterThanOrEqual(24);
    // Intentional 2-hour maintenance gap 14h ago must stay null (never coerced to 0%)
    expect(s24[0].buckets.some((b) => b.avg === null && b.sampleCount === 0)).toBe(true);
    expect(
      s24[0].buckets
        .filter((b) => b.avg !== null)
        .every((b) => (b.avg as number) >= 0 && (b.avg as number) <= 100),
    ).toBe(true);

    expect(s7[0].buckets.length).toBeGreaterThanOrEqual(7);
    expect(s30[0].buckets.length).toBeGreaterThanOrEqual(30);

    // Unconfigured humidity sensor (single_sensor scenario) returns empty series
    demo.setDemoScenario('single_sensor');
    const single = await demo.getHistory(q24);
    expect(single).toHaveLength(0);
  });
});
