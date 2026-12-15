import { describe, expect, it } from 'vitest';
import {
  computeSensorFreshness,
  computeUptime24hPct,
  degreesToCompass16,
  getMissingValueReason,
  getTemperatureTheme,
} from '@/services/freshness';
import type { SensorReading } from '@/types/weather';

const NOW_MS = Date.parse('2026-12-12T10:15:00.000Z');
const config = { staleMultiplier: 2, offlineMultiplier: 5 };

function makeReading(ageSec: number, overrides: Partial<SensorReading> = {}): SensorReading {
  const measuredAt = new Date(NOW_MS - ageSec * 1000).toISOString();
  return {
    sensorId: 'temp-01',
    type: 'temperature',
    value: 28,
    unit: '°C',
    measuredAt,
    receivedAt: measuredAt,
    quality: 'valid',
    deviceStatus: 'online',
    ...overrides,
  };
}

describe('freshness & status logic', () => {
  it('transitions from fresh -> stale -> offline based on expectedIntervalSec', () => {
    const interval = 60;
    expect(computeSensorFreshness(makeReading(90), interval, NOW_MS, config).status).toBe('fresh');
    expect(computeSensorFreshness(makeReading(120), interval, NOW_MS, config).status).toBe('fresh');

    const stale = computeSensorFreshness(makeReading(180), interval, NOW_MS, config);
    expect(stale.status).toBe('stale');
    expect(stale.ageSeconds).toBe(180);

    const offline = computeSensorFreshness(makeReading(360), interval, NOW_MS, config);
    expect(offline.status).toBe('offline');
    expect(offline.ageSeconds).toBe(360);
  });

  it('returns no_data when no reading exists and device is not explicitly offline', () => {
    expect(computeSensorFreshness(null, 60, NOW_MS, config, 'online').status).toBe('no_data');
    expect(computeSensorFreshness(null, 60, NOW_MS, config, 'offline').status).toBe('offline');
  });

  it('computes 24h uptime percentage and returns null when absent', () => {
    expect(computeUptime24hPct(1425, 1440)).toBe(99.0);
    expect(computeUptime24hPct(undefined, undefined)).toBeNull();
    expect(computeUptime24hPct(10, 0)).toBeNull();
  });

  it('converts degrees to 16-point compass including wrap-around near 360°', () => {
    expect(degreesToCompass16(0)).toBe('N');
    expect(degreesToCompass16(355)).toBe('N');
    expect(degreesToCompass16(90)).toBe('E');
    expect(degreesToCompass16(202.5)).toBe('SSW');
    expect(degreesToCompass16(null)).toBeNull();
  });

  it('returns descriptive missing-value reasons without defaulting to 0', () => {
    expect(getMissingValueReason(null, 'no_data', 'online')).toBe('No data');
    expect(getMissingValueReason(makeReading(600, { value: null, deviceStatus: 'offline' }), 'offline', 'offline')).toBe('Sensor offline');
    expect(getMissingValueReason(makeReading(20, { value: null }), 'fresh', 'online')).toBe('No reading reported');
  });

  it('selects local temperature theme strictly from actual temperature reading', () => {
    expect(getTemperatureTheme(12.4, 'valid')).toMatchObject({
      id: 'cool_misty',
      imagePath: '/images/temp-below-15.jpg',
    });
    expect(getTemperatureTheme(22.0, 'valid')).toMatchObject({
      id: 'pleasant_clear',
      imagePath: '/images/temp-15-25.jpg',
    });
    expect(getTemperatureTheme(29.6, 'valid')).toMatchObject({
      id: 'warm_sunny',
      imagePath: '/images/temp-26-35.jpg',
    });
    expect(getTemperatureTheme(37.2, 'valid')).toMatchObject({
      id: 'hot_summer',
      imagePath: '/images/temp-above-35.jpg',
    });
    expect(getTemperatureTheme(null, 'valid')).toMatchObject({
      id: 'unavailable',
      imagePath: null,
    });
    expect(getTemperatureTheme(99, 'invalid')).toMatchObject({
      id: 'unavailable',
      imagePath: null,
    });
  });
});
