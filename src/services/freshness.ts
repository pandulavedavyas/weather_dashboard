import type { WeatherConfig } from '@/config/weather-config';
import type {
  Device,
  FreshnessStatus,
  RainDetectionResult,
  RainfallAnalytics,
  Sensor,
  SensorHealthSummary,
  SensorReading,
  WeatherEffectState,
  WeatherVisual,
} from '@/types/weather';

const COMPASS_16 = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
] as const;

export function degreesToCompass16(degrees: number | null | undefined): string | null {
  if (degrees === null || degrees === undefined || !Number.isFinite(degrees)) {
    return null;
  }
  const normalized = ((degrees % 360) + 360) % 360;
  const index = Math.round(normalized / 22.5) % 16;
  return COMPASS_16[index];
}

export interface FreshnessResult {
  status: FreshnessStatus;
  ageSeconds: number | null;
}

/**
 * Evaluates freshness per sensor from its expectedIntervalSec.
 * Fresh <= staleMultiplier * expectedIntervalSec (default 2x)
 * Stale > 2x and <= offlineMultiplier * expectedIntervalSec (default 5x)
 * Offline > offlineMultiplier * expectedIntervalSec
 */
export function computeSensorFreshness(
  latestReading: SensorReading | null | undefined,
  expectedIntervalSec: number,
  nowMs: number,
  config: Pick<WeatherConfig, 'staleMultiplier' | 'offlineMultiplier'>,
  deviceStatus?: Device['status'],
): FreshnessResult {
  if (!latestReading || !latestReading.measuredAt) {
    if (deviceStatus === 'offline') {
      return { status: 'offline', ageSeconds: null };
    }
    return { status: 'no_data', ageSeconds: null };
  }

  const measuredMs = Date.parse(latestReading.measuredAt);
  if (!Number.isFinite(measuredMs)) {
    return { status: 'no_data', ageSeconds: null };
  }

  const ageSeconds = Math.max(0, Math.floor((nowMs - measuredMs) / 1000));
  const staleThreshold = expectedIntervalSec * config.staleMultiplier;
  const offlineThreshold = expectedIntervalSec * config.offlineMultiplier;

  if (ageSeconds > offlineThreshold || deviceStatus === 'offline') {
    return { status: 'offline', ageSeconds };
  }
  if (ageSeconds > staleThreshold) {
    return { status: 'stale', ageSeconds };
  }
  return { status: 'fresh', ageSeconds };
}

export function computeUptime24hPct(
  received: number | undefined,
  expected: number | undefined,
): number | null {
  if (
    received === undefined ||
    expected === undefined ||
    !Number.isFinite(received) ||
    !Number.isFinite(expected) ||
    expected <= 0
  ) {
    return null;
  }
  const pct = Math.min(100, Math.max(0, (received / expected) * 100));
  return Math.round(pct * 10) / 10;
}

export function buildSensorHealthSummaries(
  sensors: Sensor[],
  devices: Device[],
  latestReadings: Record<string, SensorReading>,
  uptime24hBySensor: Record<string, { received: number; expected: number }>,
  nowMs: number,
  config: Pick<WeatherConfig, 'staleMultiplier' | 'offlineMultiplier'>,
): SensorHealthSummary[] {
  const deviceMap = new Map(devices.map((d) => [d.deviceId, d]));

  return sensors.map((sensor) => {
    const device = deviceMap.get(sensor.deviceId);
    const latestReading = latestReadings[sensor.sensorId] ?? null;
    const freshness = computeSensorFreshness(
      latestReading,
      sensor.expectedIntervalSec,
      nowMs,
      config,
      device?.status ?? latestReading?.deviceStatus,
    );
    const uptimeRecord = uptime24hBySensor[sensor.sensorId];
    const uptime24hPct = computeUptime24hPct(uptimeRecord?.received, uptimeRecord?.expected);

    const lastCommunicationAt =
      latestReading?.receivedAt ?? latestReading?.measuredAt ?? device?.lastSeenAt ?? null;

    return {
      sensor,
      device,
      freshness: freshness.status,
      ageSeconds: freshness.ageSeconds,
      lastCommunicationAt,
      latestReading,
      uptime24hPct,
      received24hCount: uptimeRecord?.received ?? 0,
      expected24hCount: uptimeRecord?.expected ?? 0,
    };
  });
}

export function getMissingValueReason(
  reading: SensorReading | null | undefined,
  freshness: FreshnessStatus,
  deviceStatus?: Device['status'],
): string {
  if (freshness === 'offline' || deviceStatus === 'offline' || reading?.deviceStatus === 'offline') {
    return 'Sensor offline';
  }
  if (!reading) {
    return 'No data';
  }
  if (reading.value === null) {
    return 'No reading reported';
  }
  if (reading.quality === 'invalid') {
    return reading.validationIssue ?? 'Invalid reading';
  }
  return 'Unavailable';
}

export function formatAgeDuration(ageSeconds: number | null): string {
  if (ageSeconds === null || !Number.isFinite(ageSeconds)) return 'Unknown age';
  if (ageSeconds < 60) return `${ageSeconds}s ago`;
  const mins = Math.floor(ageSeconds / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ${hrs % 24}h ago`;
}

export interface TemperatureTheme {
  id: 'cool_misty' | 'pleasant_clear' | 'warm_sunny' | 'hot_summer' | 'unavailable';
  bandLabel: string;
  imagePath: string | null;
  altText: string;
}

/**
 * Selects local temperature atmosphere visual strictly from actual temperature (°C).
 * Does NOT infer rain, clouds, or sunshine from temperature alone.
 */
export function getTemperatureTheme(
  tempC: number | null | undefined,
  quality?: SensorReading['quality'],
): TemperatureTheme {
  if (tempC === null || tempC === undefined || !Number.isFinite(tempC) || quality === 'invalid') {
    return {
      id: 'unavailable',
      bandLabel: 'Reading unavailable',
      imagePath: null,
      altText: 'No valid temperature reading available',
    };
  }
  if (tempC < 15) {
    return {
      id: 'cool_misty',
      bandLabel: 'Below 15°C · Cool Atmosphere',
      imagePath: '/images/temp-below-15.jpg',
      altText: 'Cool misty blue atmospheric backdrop for temperatures below 15°C',
    };
  }
  if (tempC < 26) {
    return {
      id: 'pleasant_clear',
      bandLabel: '15–25°C · Pleasant Atmosphere',
      imagePath: '/images/temp-15-25.jpg',
      altText: 'Pleasant clear-sky atmospheric backdrop for temperatures 15 to 25°C',
    };
  }
  if (tempC <= 35) {
    return {
      id: 'warm_sunny',
      bandLabel: '26–35°C · Warm Atmosphere',
      imagePath: '/images/temp-26-35.jpg',
      altText: 'Warm atmospheric backdrop for temperatures 26 to 35°C',
    };
  }
  return {
    id: 'hot_summer',
    bandLabel: 'Above 35°C · Hot Atmosphere',
    imagePath: '/images/temp-above-35.jpg',
    altText: 'Hot summer atmospheric backdrop for temperatures above 35°C',
  };
}

export function formatAbsoluteTimestamp(iso: string | null | undefined, timezone: string): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: timezone,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(ms));
}

export function formatHeaderDate(utcMs: number, timezone: string): string {
  if (!Number.isFinite(utcMs)) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: timezone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(utcMs));
}

/**
 * Evaluates intelligent rain detection strictly from validated, fresh rainfall rate readings.
 * Never treats stale, offline, invalid, or missing data as 0 / "No rain".
 */
export function evaluateRainDetection(params: {
  rateSensor?: Sensor | null;
  rateReading?: SensorReading | null;
  rateDeviceStatus?: Device['status'];
  rainfallAnalytics?: RainfallAnalytics | null;
  nowMs: number;
  config: Pick<
    WeatherConfig,
    'staleMultiplier' | 'offlineMultiplier' | 'rainNoiseThresholdMmPerH' | 'heavyRainThresholdMmPerH'
  >;
}): RainDetectionResult {
  const {
    rateSensor,
    rateReading,
    rateDeviceStatus,
    rainfallAnalytics,
    nowMs,
    config,
  } = params;

  const dailyAccumulatedMm = rainfallAnalytics?.dailyAccumulatedMm ?? null;
  const dailyIncomplete = rainfallAnalytics?.dailyIncomplete ?? true;

  if (!rateSensor || !rateSensor.installed) {
    return {
      status: 'unavailable',
      isHeavyRain: false,
      label: 'Rainfall data unavailable',
      reason: 'Rainfall rate sensor not installed',
      rateMmPerH: null,
      dailyAccumulatedMm,
      dailyIncomplete,
      measuredAt: null,
      freshness: 'no_data',
    };
  }

  const freshness = computeSensorFreshness(
    rateReading,
    rateSensor.expectedIntervalSec,
    nowMs,
    config,
    rateDeviceStatus ?? rateReading?.deviceStatus,
  );

  if (freshness.status !== 'fresh') {
    const reason =
      freshness.status === 'stale'
        ? `Stale reading (${formatAgeDuration(freshness.ageSeconds)})`
        : freshness.status === 'offline'
          ? 'Sensor offline'
          : 'No data';
    return {
      status: 'unavailable',
      isHeavyRain: false,
      label: 'Rainfall data unavailable',
      reason,
      rateMmPerH: null,
      dailyAccumulatedMm,
      dailyIncomplete,
      measuredAt: rateReading?.measuredAt ?? null,
      freshness: freshness.status,
    };
  }

  if (!rateReading || rateReading.value === null) {
    return {
      status: 'unavailable',
      isHeavyRain: false,
      label: 'Rainfall data unavailable',
      reason: 'No reading reported',
      rateMmPerH: null,
      dailyAccumulatedMm,
      dailyIncomplete,
      measuredAt: rateReading?.measuredAt ?? null,
      freshness: freshness.status,
    };
  }

  if (rateReading.quality !== 'valid') {
    return {
      status: 'unavailable',
      isHeavyRain: false,
      label: 'Rainfall data unavailable',
      reason: rateReading.validationIssue ?? `Reading quality ${rateReading.quality}`,
      rateMmPerH: null,
      dailyAccumulatedMm,
      dailyIncomplete,
      measuredAt: rateReading.measuredAt,
      freshness: freshness.status,
    };
  }

  const rate = Math.round(rateReading.value * 100) / 100;
  if (rate > config.rainNoiseThresholdMmPerH) {
    const isHeavyRain = rate >= config.heavyRainThresholdMmPerH;
    return {
      status: 'rain_detected',
      isHeavyRain,
      label: isHeavyRain ? 'Heavy rain detected' : 'Rain detected',
      reason: isHeavyRain
        ? `Heavy rainfall (${rate} mm/h)`
        : `Active rainfall (${rate} mm/h)`,
      rateMmPerH: rate,
      dailyAccumulatedMm,
      dailyIncomplete,
      measuredAt: rateReading.measuredAt,
      freshness: freshness.status,
    };
  }

  return {
    status: 'no_rain',
    isHeavyRain: false,
    label: 'No rain currently',
    reason: rate === 0 ? '0 mm/h reported' : `Trace (${rate} mm/h) below rain threshold`,
    rateMmPerH: rate,
    dailyAccumulatedMm,
    dailyIncomplete,
    measuredAt: rateReading.measuredAt,
    freshness: freshness.status,
  };
}

/**
 * Selects local weather visual asset from validated available sensor data.
 * Never infers rainfall from temperature alone.
 */
export function selectWeatherVisual(params: {
  rainDetection: RainDetectionResult;
  temperatureSummary?: SensorHealthSummary | null;
  humiditySummary?: SensorHealthSummary | null;
  uvSummary?: SensorHealthSummary | null;
  nowMs?: number;
  timezone?: string;
}): WeatherVisual {
  const {
    rainDetection,
    temperatureSummary,
    humiditySummary,
    uvSummary,
    nowMs = Date.now(),
    timezone = 'Asia/Kolkata',
  } = params;

  if (rainDetection.status === 'rain_detected' && rainDetection.isHeavyRain) {
    return {
      kind: 'heavy_rain',
      label: 'Heavy Rain',
      imagePath: '/images/heavy-rain.jpg',
      altText: 'Heavy rain storm atmosphere for active heavy rainfall',
    };
  }

  if (rainDetection.status === 'rain_detected') {
    return {
      kind: 'rainy',
      label: 'Rainy',
      imagePath: '/images/rainy.jpg',
      altText: 'Rainy weather atmosphere for active rainfall',
    };
  }

  // Only classify cloudy from validated fresh humidity + daytime UV sensors (never inferred from temperature)
  const humValid =
    humiditySummary &&
    humiditySummary.freshness === 'fresh' &&
    humiditySummary.latestReading?.quality === 'valid' &&
    humiditySummary.latestReading.value !== null
      ? humiditySummary.latestReading.value
      : null;

  const uvValid =
    uvSummary &&
    uvSummary.freshness === 'fresh' &&
    uvSummary.latestReading?.quality === 'valid' &&
    uvSummary.latestReading.value !== null
      ? uvSummary.latestReading.value
      : null;

  if (humValid !== null && uvValid !== null && humValid >= 85 && uvValid <= 1.5) {
    const localHour = Number(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: timezone,
        hour: '2-digit',
        hour12: false,
      }).format(new Date(nowMs)),
    );
    if (localHour >= 7 && localHour <= 17) {
      return {
        kind: 'cloudy',
        label: 'Cloudy / Overcast',
        imagePath: '/images/cloudy.jpg',
        altText: 'Cloudy atmospheric backdrop from high humidity and low daytime UV',
      };
    }
  }

  const tempReading = temperatureSummary?.latestReading;
  const tempVal =
    tempReading && tempReading.value !== null && tempReading.quality !== 'invalid'
      ? tempReading.value
      : null;

  if (tempVal === null) {
    return {
      kind: 'unavailable',
      label: 'Sensor Reading Unavailable',
      imagePath: null,
      altText: 'No valid temperature reading available',
    };
  }

  if (tempVal < 15) {
    return {
      kind: 'cool',
      label: 'Cool · Below 15°C',
      imagePath: '/images/temp-below-15.jpg',
      altText: 'Cool misty blue atmospheric backdrop for temperatures below 15°C',
    };
  }
  if (tempVal < 26) {
    return {
      kind: 'clear_sunny',
      label: 'Clear / Pleasant · 15–25°C',
      imagePath: '/images/clear-sunny.jpg',
      altText: 'Clear sky sunny atmospheric backdrop for pleasant temperatures',
    };
  }
  if (tempVal <= 35) {
    return {
      kind: 'warm',
      label: 'Warm · 26–35°C',
      imagePath: '/images/temp-26-35.jpg',
      altText: 'Warm sunny atmospheric backdrop for temperatures 26 to 35°C',
    };
  }
  return {
    kind: 'hot',
    label: 'Hot · Above 35°C',
    imagePath: '/images/temp-above-35.jpg',
    altText: 'Hot summer atmospheric backdrop for temperatures above 35°C',
  };
}

/**
 * Selects lightweight animated weather effect strictly from validated, fresh IoT sensor readings.
 * Rain particle counts correspond directly to rainfall intensity (mm/h).
 * Never generates random readings or displays sunny/rain animations when sensors are unavailable.
 */
export function selectWeatherEffect(params: {
  rainDetection: RainDetectionResult;
  temperatureSummary?: SensorHealthSummary | null;
  humiditySummary?: SensorHealthSummary | null;
  uvSummary?: SensorHealthSummary | null;
  nowMs?: number;
  timezone?: string;
}): WeatherEffectState {
  const {
    rainDetection,
    temperatureSummary,
    humiditySummary,
    uvSummary,
    nowMs = Date.now(),
    timezone = 'Asia/Kolkata',
  } = params;

  const tempFreshAndValid =
    temperatureSummary &&
    temperatureSummary.freshness === 'fresh' &&
    temperatureSummary.latestReading?.quality === 'valid' &&
    temperatureSummary.latestReading.value !== null
      ? temperatureSummary.latestReading.value
      : null;

  // Sensor unavailable -> neutral background with zero particles
  if (rainDetection.status === 'unavailable' || tempFreshAndValid === null) {
    return {
      kind: 'unavailable',
      intensityLabel: 'Sensors unavailable · Neutral backdrop',
      rainfallRateMmPerH: rainDetection.rateMmPerH,
      temperatureC: tempFreshAndValid,
      rainParticleCount: 0,
    };
  }

  // Active precipitation
  if (rainDetection.status === 'rain_detected' && rainDetection.rateMmPerH !== null) {
    const rate = rainDetection.rateMmPerH;

    // Freezing / near-freezing precipitation -> Snow particles
    if (tempFreshAndValid <= 2.0) {
      return {
        kind: 'snow',
        intensityLabel: 'Snowfall conditions',
        rainfallRateMmPerH: rate,
        temperatureC: tempFreshAndValid,
        rainParticleCount: 0,
      };
    }

    if (rate >= 7.6) {
      return {
        kind: 'heavy_rain',
        intensityLabel: `Heavy rain (${rate} mm/h)`,
        rainfallRateMmPerH: rate,
        temperatureC: tempFreshAndValid,
        rainParticleCount: 130,
      };
    }

    if (rate >= 2.5) {
      return {
        kind: 'moderate_rain',
        intensityLabel: `Moderate rain (${rate} mm/h)`,
        rainfallRateMmPerH: rate,
        temperatureC: tempFreshAndValid,
        rainParticleCount: 68,
      };
    }

    return {
      kind: 'light_rain',
      intensityLabel: `Light rain (${rate} mm/h)`,
      rainfallRateMmPerH: rate,
      temperatureC: tempFreshAndValid,
      rainParticleCount: 28,
    };
  }

  // Dry / No rain currently -> remove all rain particles
  if (tempFreshAndValid <= 0) {
    return {
      kind: 'snow',
      intensityLabel: 'Freezing · Snow particles',
      rainfallRateMmPerH: rainDetection.rateMmPerH,
      temperatureC: tempFreshAndValid,
      rainParticleCount: 0,
    };
  }

  const humValid =
    humiditySummary &&
    humiditySummary.freshness === 'fresh' &&
    humiditySummary.latestReading?.quality === 'valid' &&
    humiditySummary.latestReading.value !== null
      ? humiditySummary.latestReading.value
      : null;

  const uvValid =
    uvSummary &&
    uvSummary.freshness === 'fresh' &&
    uvSummary.latestReading?.quality === 'valid' &&
    uvSummary.latestReading.value !== null
      ? uvSummary.latestReading.value
      : null;

  if (humValid !== null && uvValid !== null && humValid >= 85 && uvValid <= 1.5) {
    const localHour = Number(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: timezone,
        hour: '2-digit',
        hour12: false,
      }).format(new Date(nowMs)),
    );
    if (localHour >= 7 && localHour <= 17) {
      return {
        kind: 'cloudy',
        intensityLabel: 'Overcast · Moving clouds',
        rainfallRateMmPerH: rainDetection.rateMmPerH,
        temperatureC: tempFreshAndValid,
        rainParticleCount: 0,
      };
    }
  }

  return {
    kind: 'sunny',
    intensityLabel: 'Clear · Subtle sunlight & clouds',
    rainfallRateMmPerH: rainDetection.rateMmPerH,
    temperatureC: tempFreshAndValid,
    rainParticleCount: 0,
  };
}
