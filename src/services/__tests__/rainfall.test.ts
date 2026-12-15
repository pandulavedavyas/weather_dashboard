import { describe, expect, it } from 'vitest';
import { getWeatherConfig } from '@/config/weather-config';
import {
  aggregateReadingsToHistory,
  computeRainfallAnalytics,
  computeRainfallIntervals,
} from '@/services/aggregation';
import { DemoAdapter } from '@/services/demo-adapter';
import {
  evaluateRainDetection,
  selectWeatherEffect,
  selectWeatherVisual,
} from '@/services/freshness';
import type { Sensor, SensorHealthSummary, SensorReading } from '@/types/weather';

const accumSensor: Sensor = {
  sensorId: 'rain-accum-01',
  deviceId: 'esp32-roof-01',
  name: 'Tipping Bucket Counter',
  type: 'rainfall',
  unit: 'mm',
  installed: true,
  expectedIntervalSec: 300,
  rainfallKind: 'accumulation_mm',
  isCumulativeCounter: true,
};

const rateSensor: Sensor = {
  sensorId: 'rain-rate-01',
  deviceId: 'esp32-roof-01',
  name: 'Rainfall Rate',
  type: 'rainfall',
  unit: 'mm/h',
  installed: true,
  expectedIntervalSec: 60,
  rainfallKind: 'rate_mm_per_h',
};

function makeAccumReading(iso: string, value: number): SensorReading {
  return {
    sensorId: 'rain-accum-01',
    type: 'rainfall',
    value,
    unit: 'mm',
    measuredAt: iso,
    receivedAt: iso,
    quality: 'valid',
    deviceStatus: 'online',
    rainfallKind: 'accumulation_mm',
    isCumulativeCounter: true,
  };
}

describe('rainfall counter-reset & incomplete-data logic', () => {
  it('handles ESP32 cumulative counter resets without negative or inflated totals', () => {
    const readings = [
      makeAccumReading('2026-12-12T05:00:00.000Z', 10.0),
      makeAccumReading('2026-12-12T05:05:00.000Z', 12.5), // +2.5
      makeAccumReading('2026-12-12T05:10:00.000Z', 0.0),  // reset -> +0.0
      makeAccumReading('2026-12-12T05:15:00.000Z', 1.2),  // +1.2
      makeAccumReading('2026-12-12T05:20:00.000Z', 2.0),  // +0.8
    ];

    const { intervals, resetCount } = computeRainfallIntervals(readings, true);
    expect(resetCount).toBe(1);
    const total = intervals.reduce((acc, it) => acc + it.deltaMm, 0);
    expect(total).toBeCloseTo(4.5, 5);
  });

  it('aggregates rainfall accumulation as bucket sum and keeps gaps null', () => {
    const readings = [
      makeAccumReading('2026-12-12T08:00:00.000Z', 5.0),
      makeAccumReading('2026-12-12T08:15:00.000Z', 6.4),
      makeAccumReading('2026-12-12T08:30:00.000Z', 7.0),
    ];

    const series = aggregateReadingsToHistory(accumSensor, readings, {
      preset: 'hourly',
      fromIso: '2026-12-12T08:00:00.000Z',
      toIso: '2026-12-12T10:00:00.000Z',
      granularity: '1h',
      timezone: 'Asia/Kolkata',
    });

    expect(series.aggregationMethod).toBe('sum');
    expect(series.buckets[0].sum).toBeCloseTo(2.0, 5);
    expect(series.buckets[1].sum).toBeNull();
  });

  it('marks daily rainfall as incomplete data when gaps may hide precipitation', () => {
    const nowMs = Date.parse('2026-12-12T02:00:00.000Z'); // 07:30 IST
    // Only 2 readings since midnight IST (2026-12-11T18:30:00Z) -> large gap!
    const readings = [
      makeAccumReading('2026-12-11T18:35:00.000Z', 1.0),
      makeAccumReading('2026-12-12T01:55:00.000Z', 3.4),
    ];

    const analytics = computeRainfallAnalytics({
      rateSensor,
      latestRateReading: {
        sensorId: 'rain-rate-01',
        type: 'rainfall',
        value: 4.8,
        unit: 'mm/h',
        measuredAt: '2026-12-12T01:59:00.000Z',
        receivedAt: '2026-12-12T01:59:02.000Z',
        quality: 'valid',
        deviceStatus: 'online',
        rainfallKind: 'rate_mm_per_h',
      },
      accumSensor,
      accumReadings: readings,
      nowMs,
      timeZone: 'Asia/Kolkata',
    });

    expect(analytics.liveRateMmPerH).toBe(4.8);
    expect(analytics.dailyAccumulatedMm).toBeCloseTo(2.4, 5);
    expect(analytics.dailyIncomplete).toBe(true);
  });
});

describe('intelligent rain detection, weather visuals, and prediction', () => {
  const NOW_MS = Date.parse('2026-12-12T10:15:00.000Z');
  const config = getWeatherConfig();

  function makeRate(
    ageSec: number,
    value: number | null,
    overrides: Partial<SensorReading> = {},
  ): SensorReading {
    const iso = new Date(NOW_MS - ageSec * 1000).toISOString();
    return {
      sensorId: 'rain-rate-01',
      type: 'rainfall',
      rainfallKind: 'rate_mm_per_h',
      value,
      unit: 'mm/h',
      measuredAt: iso,
      receivedAt: iso,
      quality: 'valid',
      deviceStatus: 'online',
      ...overrides,
    };
  }

  it('Scenario 1: zero rainfall with fresh sensor -> No rain currently', () => {
    const res = evaluateRainDetection({
      rateSensor,
      rateReading: makeRate(30, 0),
      nowMs: NOW_MS,
      config,
    });
    expect(res.status).toBe('no_rain');
    expect(res.label).toBe('No rain currently');
    expect(res.rateMmPerH).toBe(0);
  });

  it('Scenario 2: positive rainfall with fresh sensor -> Rain detected (and filters trace noise)', () => {
    const noise = evaluateRainDetection({
      rateSensor,
      rateReading: makeRate(20, 0.05),
      nowMs: NOW_MS,
      config,
    });
    expect(noise.status).toBe('no_rain');

    const rain = evaluateRainDetection({
      rateSensor,
      rateReading: makeRate(20, 2.4),
      nowMs: NOW_MS,
      config,
    });
    expect(rain.status).toBe('rain_detected');
    expect(rain.isHeavyRain).toBe(false);
    expect(rain.label).toBe('Rain detected');

    const heavy = evaluateRainDetection({
      rateSensor,
      rateReading: makeRate(20, 12.0),
      nowMs: NOW_MS,
      config,
    });
    expect(heavy.status).toBe('rain_detected');
    expect(heavy.isHeavyRain).toBe(true);
    expect(heavy.label).toBe('Heavy rain detected');
  });

  it('Scenario 3: missing rainfall value -> Rainfall data unavailable (never zero or No rain)', () => {
    const res = evaluateRainDetection({
      rateSensor,
      rateReading: makeRate(20, null),
      nowMs: NOW_MS,
      config,
    });
    expect(res.status).toBe('unavailable');
    expect(res.label).toBe('Rainfall data unavailable');
    expect(res.rateMmPerH).toBeNull();
  });

  it('Scenario 4: offline rainfall sensor -> Rainfall data unavailable', () => {
    const res = evaluateRainDetection({
      rateSensor,
      rateReading: makeRate(600, 0, { deviceStatus: 'offline' }),
      rateDeviceStatus: 'offline',
      nowMs: NOW_MS,
      config,
    });
    expect(res.status).toBe('unavailable');
    expect(res.label).toBe('Rainfall data unavailable');
  });

  it('Scenario 5: stale rainfall measurement -> Rainfall data unavailable', () => {
    const res = evaluateRainDetection({
      rateSensor,
      rateReading: makeRate(240, 0),
      nowMs: NOW_MS,
      config,
    });
    expect(res.status).toBe('unavailable');
    expect(res.label).toBe('Rainfall data unavailable');
    expect(res.reason).toContain('Stale');
  });

  it('Scenario 6: historical rainfall with no current rainfall', async () => {
    const demo = new DemoAdapter({ ...config, dataMode: 'demo' });
    demo.setDemoScenario('normal');
    const snap = await demo.getSnapshot('main-block');
    const analytics = await demo.getRainfallAnalytics('main-block');
    const sensor = snap.sensors.find((s) => s.sensorId === 'rain-rate-01');
    const det = evaluateRainDetection({
      rateSensor: sensor,
      rateReading: snap.latestReadings['rain-rate-01'],
      rainfallAnalytics: analytics,
      nowMs: demo.getReferenceNowMs(),
      config,
    });
    expect(det.status).toBe('no_rain');
    expect(analytics.monthlyTotalMm).toBeGreaterThan(0);
  });

  it('Scenario 7: rain prediction model unavailable returns clear disconnected state', async () => {
    const demo = new DemoAdapter({ ...config, dataMode: 'demo' });
    const pred = await demo.getRainPrediction('main-block');
    expect(pred.configured).toBe(false);
    expect(pred.predictions).toHaveLength(0);
    expect(pred.message).toBe('Rain prediction unavailable — prediction model not connected');
  });

  it('selects weather visual assets strictly from validated sensor state without inferring rain from temperature', () => {
    const tempSummary: SensorHealthSummary = {
      sensor: {
        sensorId: 'temp-01',
        deviceId: 'esp32-roof-01',
        name: 'Temp',
        type: 'temperature',
        unit: '°C',
        installed: true,
        expectedIntervalSec: 60,
      },
      freshness: 'fresh',
      ageSeconds: 20,
      lastCommunicationAt: new Date(NOW_MS).toISOString(),
      latestReading: {
        sensorId: 'temp-01',
        type: 'temperature',
        value: 12,
        unit: '°C',
        measuredAt: new Date(NOW_MS).toISOString(),
        receivedAt: new Date(NOW_MS).toISOString(),
        quality: 'valid',
        deviceStatus: 'online',
      },
      uptime24hPct: 100,
      received24hCount: 1440,
      expected24hCount: 1440,
    };

    const dry = evaluateRainDetection({
      rateSensor,
      rateReading: makeRate(20, 0),
      nowMs: NOW_MS,
      config,
    });
    expect(selectWeatherVisual({ rainDetection: dry, temperatureSummary: tempSummary }).kind).toBe('cool');

    const rainy = evaluateRainDetection({
      rateSensor,
      rateReading: makeRate(20, 3.0),
      nowMs: NOW_MS,
      config,
    });
    expect(selectWeatherVisual({ rainDetection: rainy, temperatureSummary: tempSummary }).kind).toBe('rainy');

    const heavy = evaluateRainDetection({
      rateSensor,
      rateReading: makeRate(20, 10.5),
      nowMs: NOW_MS,
      config,
    });
    expect(selectWeatherVisual({ rainDetection: heavy, temperatureSummary: tempSummary }).kind).toBe('heavy_rain');
  });

  it('selects animated weather effects with intensity-scaled rain particle counts and neutral unavailable fallback', () => {
    const makeTempSummary = (tempC: number | null, ageSec = 20): SensorHealthSummary => ({
      sensor: {
        sensorId: 'temp-01',
        deviceId: 'esp32-roof-01',
        name: 'Temp',
        type: 'temperature',
        unit: '°C',
        installed: true,
        expectedIntervalSec: 60,
      },
      freshness: ageSec > 120 ? 'stale' : 'fresh',
      ageSeconds: ageSec,
      lastCommunicationAt: new Date(NOW_MS - ageSec * 1000).toISOString(),
      latestReading: {
        sensorId: 'temp-01',
        type: 'temperature',
        value: tempC,
        unit: '°C',
        measuredAt: new Date(NOW_MS - ageSec * 1000).toISOString(),
        receivedAt: new Date(NOW_MS - ageSec * 1000).toISOString(),
        quality: 'valid',
        deviceStatus: 'online',
      },
      uptime24hPct: 100,
      received24hCount: 1440,
      expected24hCount: 1440,
    });

    const dry = evaluateRainDetection({ rateSensor, rateReading: makeRate(20, 0), nowMs: NOW_MS, config });
    const light = evaluateRainDetection({ rateSensor, rateReading: makeRate(20, 1.2), nowMs: NOW_MS, config });
    const moderate = evaluateRainDetection({ rateSensor, rateReading: makeRate(20, 4.2), nowMs: NOW_MS, config });
    const heavy = evaluateRainDetection({ rateSensor, rateReading: makeRate(20, 11.4), nowMs: NOW_MS, config });
    const unavailableRain = evaluateRainDetection({ rateSensor, rateReading: makeRate(20, null), nowMs: NOW_MS, config });

    const warmTemp = makeTempSummary(27);
    const freezingTemp = makeTempSummary(-1.4);

    // 1. Sunny + No rain removes rain particles
    const sunnyFx = selectWeatherEffect({ rainDetection: dry, temperatureSummary: warmTemp });
    expect(sunnyFx.kind).toBe('sunny');
    expect(sunnyFx.rainParticleCount).toBe(0);

    // 2. Snow
    const snowFx = selectWeatherEffect({ rainDetection: light, temperatureSummary: freezingTemp });
    expect(snowFx.kind).toBe('snow');
    expect(snowFx.rainParticleCount).toBe(0);

    // 3, 4, 5. Light < Moderate < Heavy particle counts
    const lightFx = selectWeatherEffect({ rainDetection: light, temperatureSummary: warmTemp });
    const modFx = selectWeatherEffect({ rainDetection: moderate, temperatureSummary: warmTemp });
    const heavyFx = selectWeatherEffect({ rainDetection: heavy, temperatureSummary: warmTemp });

    expect(lightFx.kind).toBe('light_rain');
    expect(modFx.kind).toBe('moderate_rain');
    expect(heavyFx.kind).toBe('heavy_rain');
    expect(lightFx.rainParticleCount).toBeGreaterThan(0);
    expect(modFx.rainParticleCount).toBeGreaterThan(lightFx.rainParticleCount);
    expect(heavyFx.rainParticleCount).toBeGreaterThan(modFx.rainParticleCount);

    // 7. Sensor unavailable -> neutral background with 0 particles
    const unavailableFx = selectWeatherEffect({ rainDetection: unavailableRain, temperatureSummary: warmTemp });
    expect(unavailableFx.kind).toBe('unavailable');
    expect(unavailableFx.rainParticleCount).toBe(0);

    const staleTempFx = selectWeatherEffect({ rainDetection: dry, temperatureSummary: makeTempSummary(25, 240) });
    expect(staleTempFx.kind).toBe('unavailable');
  });
});
