import type { WeatherConfig } from '@/config/weather-config';
import type {
  DemoScenario,
  Device,
  MetricType,
  Sensor,
  SensorReading,
  StationInfo,
  WeatherSnapshot,
} from '@/types/weather';
import { validateAndDedupeReadings } from '@/services/validation';

// Deterministic fixed reference timestamp: 2026-12-12T10:15:00.000Z (15:45:00 IST)
export const DEMO_REFERENCE_NOW_ISO = '2026-12-12T10:15:00.000Z';
export const DEMO_REFERENCE_NOW_MS = Date.parse(DEMO_REFERENCE_NOW_ISO);

export const DEMO_STATIONS: StationInfo[] = [
  {
    stationId: 'main-block',
    name: 'Main Academic Block',
    location: 'Rooftop Mast · 18m AGL',
  },
  {
    stationId: 'hostel-ground',
    name: 'East Sports Ground',
    location: 'Open Lawn · 2m AGL',
  },
];

function buildBaseDevices(scenario: DemoScenario): Device[] {
  if (scenario === 'empty') return [];

  const windOffline = scenario === 'partial_offline';

  return [
    {
      deviceId: 'esp32-roof-01',
      name: 'ESP32-S3 Rooftop Node A',
      stationId: 'main-block',
      status: 'online',
      lastSeenAt: new Date(DEMO_REFERENCE_NOW_MS - 35_000).toISOString(),
      firmware: 'v2.4.1-bme',
      rssiDbm: -62,
      batteryPct: 94,
      expectedIntervalSec: 60,
    },
    {
      deviceId: 'esp32-wind-01',
      name: 'ESP32-S3 Anemometer Node B',
      stationId: 'main-block',
      status: windOffline ? 'offline' : 'online',
      lastSeenAt: new Date(
        DEMO_REFERENCE_NOW_MS - (windOffline ? 18 * 60_000 : 42_000),
      ).toISOString(),
      firmware: 'v2.4.1-anem',
      rssiDbm: windOffline ? -91 : -68,
      batteryPct: windOffline ? 12 : 88,
      expectedIntervalSec: 60,
    },
    {
      deviceId: 'esp32-ground-01',
      name: 'ESP32 Lawn Rain Node C',
      stationId: 'hostel-ground',
      status: 'online',
      lastSeenAt: new Date(DEMO_REFERENCE_NOW_MS - 48_000).toISOString(),
      firmware: 'v2.3.8-rain',
      rssiDbm: -74,
      // Deliberately omit batteryPct to verify optional fields are hidden when absent
      expectedIntervalSec: 60,
    },
  ];
}

function buildBaseSensors(scenario: DemoScenario): Sensor[] {
  if (scenario === 'empty') return [];

  const partialOnly = scenario === 'partial_sensors';
  const singleOnly = scenario === 'single_sensor';

  return [
    {
      sensorId: 'temp-01',
      deviceId: 'esp32-roof-01',
      stationId: 'main-block',
      name: 'Ambient Temperature',
      type: 'temperature',
      unit: '°C',
      installed: true,
      expectedIntervalSec: 60,
    },
    {
      sensorId: 'hum-01',
      deviceId: 'esp32-roof-01',
      stationId: 'main-block',
      name: 'Relative Humidity',
      type: 'humidity',
      unit: '%',
      installed: !singleOnly,
      expectedIntervalSec: 60,
    },
    {
      sensorId: 'press-01',
      deviceId: 'esp32-roof-01',
      stationId: 'main-block',
      name: 'Barometric Pressure',
      type: 'pressure',
      unit: 'hPa',
      installed: !singleOnly && !partialOnly,
      expectedIntervalSec: 60,
    },
    {
      sensorId: 'rain-rate-01',
      deviceId: 'esp32-roof-01',
      stationId: 'main-block',
      name: 'Rainfall Rate (Live)',
      type: 'rainfall',
      unit: 'mm/h',
      installed: !singleOnly,
      expectedIntervalSec: 60,
      rainfallKind: 'rate_mm_per_h',
    },
    {
      sensorId: 'rain-accum-01',
      deviceId: 'esp32-roof-01',
      stationId: 'main-block',
      name: 'Tipping Bucket Counter',
      type: 'rainfall',
      unit: 'mm',
      installed: !singleOnly && !partialOnly,
      expectedIntervalSec: 300,
      rainfallKind: 'accumulation_mm',
      isCumulativeCounter: true,
    },
    {
      sensorId: 'wind-spd-01',
      deviceId: 'esp32-wind-01',
      stationId: 'main-block',
      name: 'Wind Speed',
      type: 'wind_speed',
      unit: 'km/h',
      installed: !singleOnly && !partialOnly,
      expectedIntervalSec: 60,
    },
    {
      sensorId: 'wind-dir-01',
      deviceId: 'esp32-wind-01',
      stationId: 'main-block',
      name: 'Wind Vane Direction',
      type: 'wind_direction',
      unit: '°',
      installed: !singleOnly && !partialOnly,
      expectedIntervalSec: 60,
    },
    {
      sensorId: 'uv-01',
      deviceId: 'esp32-roof-01',
      stationId: 'main-block',
      name: 'UV Index',
      type: 'uv_index',
      unit: 'UV',
      installed: !singleOnly && !partialOnly,
      expectedIntervalSec: 120,
    },
    {
      sensorId: 'temp-02',
      deviceId: 'esp32-ground-01',
      stationId: 'hostel-ground',
      name: 'Lawn Air Temperature',
      type: 'temperature',
      unit: '°C',
      installed: !singleOnly && !partialOnly,
      expectedIntervalSec: 60,
    },
    {
      sensorId: 'hum-02',
      deviceId: 'esp32-ground-01',
      stationId: 'hostel-ground',
      name: 'Lawn Humidity',
      type: 'humidity',
      unit: '%',
      installed: !singleOnly && !partialOnly,
      expectedIntervalSec: 60,
    },
    {
      sensorId: 'rain-rate-02',
      deviceId: 'esp32-ground-01',
      stationId: 'hostel-ground',
      name: 'Lawn Rainfall Rate',
      type: 'rainfall',
      unit: 'mm/h',
      installed: !singleOnly && !partialOnly,
      expectedIntervalSec: 60,
      rainfallKind: 'rate_mm_per_h',
    },
    {
      sensorId: 'rain-accum-02',
      deviceId: 'esp32-ground-01',
      stationId: 'hostel-ground',
      name: 'Lawn Tipping Bucket',
      type: 'rainfall',
      unit: 'mm',
      installed: !singleOnly && !partialOnly,
      expectedIntervalSec: 300,
      rainfallKind: 'accumulation_mm',
      isCumulativeCounter: true,
    },
  ];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Deterministic periodic signal generators (strictly seeded, non-random).
 */
function deterministicValue(type: MetricType, utcMs: number, stationOffset: number): number {
  const hours = (utcMs / 3_600_000) % 24;
  const days = Math.floor(utcMs / 86_400_000);
  const diurnalPhase = ((hours - 8.5) / 24) * 2 * Math.PI;

  switch (type) {
    case 'temperature':
      return round2(
        25.4 +
          4.2 * Math.sin(diurnalPhase) +
          0.9 * Math.cos(days * 0.7) +
          stationOffset * -0.6,
      );
    case 'humidity':
      return round2(
        64 -
          14 * Math.sin(diurnalPhase) +
          6 * Math.sin(days * 0.9) +
          stationOffset * 3.5,
      );
    case 'pressure':
      return round2(
        1012.6 +
          1.8 * Math.sin((hours / 12) * 2 * Math.PI) +
          2.4 * Math.cos(days * 0.4),
      );
    case 'wind_speed':
      return round2(
        Math.max(1.2, 11.4 + 5.1 * Math.sin(diurnalPhase + 0.4) + 3.2 * Math.cos(hours * 1.3)),
      );
    case 'wind_direction': {
      const raw = 355 + 22 * Math.sin(hours * 0.45 + days * 0.3);
      return round2(((raw % 360) + 360) % 360);
    }
    case 'uv_index': {
      const solar = Math.sin(((hours - 1.0) / 12) * Math.PI);
      if (hours < 1.0 || hours > 13.0 || solar <= 0) return 0;
      return round2(Math.min(11, 7.6 * solar));
    }
    case 'rainfall':
      return 0;
  }
}

function deterministicRainStepMm(
  utcMs: number,
  stationOffset: number,
  scenario: DemoScenario = 'normal',
): number {
  const stepIdx = Math.floor(utcMs / 300_000);
  const hours = (utcMs / 3_600_000) % 24;
  const dayIndex = Math.floor((DEMO_REFERENCE_NOW_MS - utcMs) / 86_400_000);

  // Today (dayIndex === 0):
  // - In 'normal' (and most dry-now scenarios), morning rain ended earlier (04:00..06:30 UTC), so current rain rate is 0 mm/h ("No rain currently") while daily & historical rainfall exist!
  // - In 'rain_active' or 'counter_reset_gaps', active afternoon rain continues right up to DEMO_REFERENCE_NOW_MS!
  if (dayIndex === 0) {
    if (
      (scenario === 'light_rain' ||
        scenario === 'rain_active' ||
        scenario === 'heavy_rain' ||
        scenario === 'snow' ||
        scenario === 'counter_reset_gaps') &&
      hours >= 8.0 &&
      hours <= 10.25
    ) {
      const wave = Math.sin(((hours - 8.0) / 2.25) * Math.PI * 0.7 + 0.3);
      const scale =
        scenario === 'heavy_rain'
          ? 0.95
          : scenario === 'rain_active'
            ? 0.35
            : 0.12;
      return round2(
        Math.max(
          0.08,
          scale * wave + 0.04 * Math.cos(stepIdx * 0.6) + stationOffset * 0.02,
        ),
      );
    }
    if (hours >= 4.0 && hours <= 6.2) {
      const morningWave = Math.sin(((hours - 4.0) / 2.2) * Math.PI);
      return round2(Math.max(0, 0.28 * morningWave));
    }
    return 0;
  }

  // Deterministic rainy days over the past month (days 2, 4, 8, 10, 14, 19, 23, 27)
  const rainyDays = new Set([2, 4, 8, 10, 14, 19, 23, 27]);
  if (!rainyDays.has(dayIndex)) return 0;

  const windowStart = 3 + (dayIndex % 6);
  if (hours >= windowStart && hours <= windowStart + 3) {
    const intensity = 0.35 + (dayIndex % 3) * 0.25;
    const pulse = 0.5 + 0.5 * Math.sin(stepIdx * 0.7 + dayIndex);
    return round2(intensity * pulse);
  }
  return 0;
}

export function buildDemoReadingsHistory(
  sensors: Sensor[],
  scenario: DemoScenario,
  config: WeatherConfig,
  daysBack: number = 31,
): SensorReading[] {
  if (scenario === 'empty') return [];

  const raw: SensorReading[] = [];
  const startMs = DEMO_REFERENCE_NOW_MS - daysBack * 86_400_000;
  const recentCutoffMs = DEMO_REFERENCE_NOW_MS - 48 * 3_600_000;
  const gapStartMs = DEMO_REFERENCE_NOW_MS - 14 * 3_600_000;
  const gapEndMs = DEMO_REFERENCE_NOW_MS - 12 * 3_600_000;

  const resetGapStartMs = DEMO_REFERENCE_NOW_MS - 90 * 60_000;
  const resetGapEndMs = DEMO_REFERENCE_NOW_MS - 45 * 60_000;
  const resetPointMs = DEMO_REFERENCE_NOW_MS - 40 * 60_000;

  for (const sensor of sensors) {
    if (!sensor.installed) continue;
    const stationOffset = sensor.stationId === 'hostel-ground' ? 1 : 0;

    if (sensor.type === 'rainfall' && sensor.rainfallKind === 'accumulation_mm') {
      let cumulativeCounter = 12.4;
      let didResetToday = false;

      for (
        let t = Math.floor(startMs / 300_000) * 300_000;
        t <= DEMO_REFERENCE_NOW_MS;
        t += 300_000
      ) {
        if (scenario === 'counter_reset_gaps' && t >= resetGapStartMs && t < resetGapEndMs) {
          continue;
        }
        if (t >= gapStartMs && t < gapEndMs && scenario !== 'counter_reset_gaps') {
          continue;
        }

        const stepRain = deterministicRainStepMm(t, stationOffset, scenario);

        if (scenario === 'counter_reset_gaps' && !didResetToday && t >= resetPointMs) {
          cumulativeCounter = 0.6;
          didResetToday = true;
        } else {
          cumulativeCounter = round2(cumulativeCounter + stepRain);
        }

        raw.push({
          sensorId: sensor.sensorId,
          deviceId: sensor.deviceId,
          stationId: sensor.stationId,
          type: 'rainfall',
          value: cumulativeCounter,
          unit: 'mm',
          measuredAt: new Date(t).toISOString(),
          receivedAt: new Date(t + 3_000).toISOString(),
          quality: 'valid',
          deviceStatus: 'online',
          rainfallKind: 'accumulation_mm',
          isCumulativeCounter: true,
        });
      }
      continue;
    }

    const timestamps: number[] = [];
    for (
      let t = Math.floor(startMs / 3_600_000) * 3_600_000;
      t < recentCutoffMs;
      t += 3_600_000
    ) {
      timestamps.push(t);
    }
    for (
      let t = Math.floor(recentCutoffMs / 300_000) * 300_000;
      t <= DEMO_REFERENCE_NOW_MS;
      t += 300_000
    ) {
      timestamps.push(t);
    }

    for (const t of timestamps) {
      if (t >= gapStartMs && t < gapEndMs) {
        continue;
      }
      if (
        scenario === 'partial_offline' &&
        (sensor.deviceId === 'esp32-wind-01' || sensor.sensorId === 'uv-01') &&
        t > DEMO_REFERENCE_NOW_MS - 18 * 60_000
      ) {
        continue;
      }

      const val =
        sensor.type === 'rainfall'
          ? round2(deterministicRainStepMm(t, stationOffset, scenario) * 12)
          : deterministicValue(sensor.type, t, stationOffset);

      raw.push({
        sensorId: sensor.sensorId,
        deviceId: sensor.deviceId,
        stationId: sensor.stationId,
        type: sensor.type,
        value: val,
        unit: sensor.unit,
        measuredAt: new Date(t).toISOString(),
        receivedAt: new Date(t + 2_000).toISOString(),
        quality: 'valid',
        deviceStatus:
          scenario === 'partial_offline' && sensor.deviceId === 'esp32-wind-01'
            ? 'offline'
            : 'online',
        rainfallKind: sensor.rainfallKind,
      });
    }
  }

  return validateAndDedupeReadings(raw, config, DEMO_REFERENCE_NOW_MS, false).readings;
}

export function buildDemoSnapshot(
  scenario: DemoScenario,
  config: WeatherConfig,
  stationId?: string,
): {
  snapshot: WeatherSnapshot;
  historyReadings: SensorReading[];
} {
  const allDevices = buildBaseDevices(scenario);
  const allSensors = buildBaseSensors(scenario);

  const devices = stationId
    ? allDevices.filter((d) => d.stationId === stationId)
    : allDevices;
  const sensors = stationId
    ? allSensors.filter((s) => s.stationId === stationId)
    : allSensors;

  const historyReadings = buildDemoReadingsHistory(sensors, scenario, config, 31);
  const latestReadings: Record<string, SensorReading> = {};
  const uptime24hBySensor: Record<string, { received: number; expected: number }> = {};
  const diagnostics = [];

  for (const sensor of sensors) {
    if (!sensor.installed) continue;

    const sensorHist = historyReadings.filter((r) => r.sensorId === sensor.sensorId);
    const lastHist = sensorHist[sensorHist.length - 1];
    const stationOffset = sensor.stationId === 'hostel-ground' ? 1 : 0;

    let ageMs = 35_000;
    let value: number | null =
      lastHist?.value ??
      deterministicValue(sensor.type, DEMO_REFERENCE_NOW_MS, stationOffset);
    let deviceStatus: Device['status'] = 'online';
    let quality: SensorReading['quality'] = 'valid';
    const unit = sensor.unit;
    let validationIssue: string | undefined;

    if (scenario === 'snow' && sensor.type === 'temperature') {
      value = -1.4;
    }

    if (scenario === 'light_rain' && sensor.type === 'rainfall' && sensor.rainfallKind === 'rate_mm_per_h') {
      value = 1.2;
    }

    if (scenario === 'rain_active' && sensor.type === 'rainfall' && sensor.rainfallKind === 'rate_mm_per_h') {
      value = 4.2;
    }

    if (scenario === 'heavy_rain' && sensor.type === 'rainfall' && sensor.rainfallKind === 'rate_mm_per_h') {
      value = 11.4;
    }

    if (
      scenario === 'stale' &&
      (sensor.sensorId === 'hum-01' ||
        sensor.sensorId === 'press-01' ||
        sensor.sensorId === 'rain-rate-01')
    ) {
      ageMs = 240_000;
    }

    if (scenario === 'stale' && sensor.sensorId === 'uv-01') {
      value = 19.4;
      quality = 'invalid';
      validationIssue = 'Out-of-range value 19.4 UV for uv_index (expected 0..16)';
    }

    if (scenario === 'partial_offline') {
      if (sensor.deviceId === 'esp32-wind-01') {
        ageMs = 18 * 60_000;
        value = null;
        deviceStatus = 'offline';
      } else if (sensor.sensorId === 'uv-01' || sensor.sensorId === 'rain-rate-01') {
        ageMs = 45_000;
        value = null;
        deviceStatus = 'online';
      }
    }

    const measuredAt = new Date(DEMO_REFERENCE_NOW_MS - ageMs).toISOString();
    const receivedAt = new Date(
      DEMO_REFERENCE_NOW_MS - Math.max(0, ageMs - 2_000),
    ).toISOString();

    const candidate: SensorReading = {
      sensorId: sensor.sensorId,
      deviceId: sensor.deviceId,
      stationId: sensor.stationId,
      type: sensor.type,
      value,
      unit,
      measuredAt,
      receivedAt,
      quality,
      deviceStatus,
      rainfallKind: sensor.rainfallKind,
      isCumulativeCounter: sensor.isCumulativeCounter,
      validationIssue,
    };

    const validated = validateAndDedupeReadings(
      [candidate],
      config,
      DEMO_REFERENCE_NOW_MS,
      false,
    );
    diagnostics.push(...validated.diagnostics);
    if (validated.readings[0]) {
      latestReadings[sensor.sensorId] = validated.readings[0];
    }

    const expected24h = Math.floor(86_400 / sensor.expectedIntervalSec);
    const uptimeFactor =
      scenario === 'partial_offline' && sensor.deviceId === 'esp32-wind-01'
        ? 0.72
        : scenario === 'counter_reset_gaps' && sensor.type === 'rainfall'
          ? 0.89
          : 0.992;
    uptime24hBySensor[sensor.sensorId] = {
      received: Math.round(expected24h * uptimeFactor),
      expected: expected24h,
    };
  }

  return {
    snapshot: {
      devices,
      sensors,
      latestReadings,
      uptime24hBySensor,
      stations: DEMO_STATIONS,
      fetchedAt: DEMO_REFERENCE_NOW_ISO,
      diagnostics,
    },
    historyReadings,
  };
}
