import type { WeatherConfig } from '@/config/weather-config';
import type {
  Device,
  HistoryBucket,
  HistoryQuery,
  HistorySeries,
  MetricType,
  Sensor,
  SensorReading,
  StationInfo,
  ValidationDiagnostic,
} from '@/types/weather';
import {
  validateAndDedupeReadings,
  validateDevices,
  validateSensors,
} from '@/services/validation';

type UnknownRecord = Record<string, unknown>;

function asRecord(val: unknown): UnknownRecord | null {
  return typeof val === 'object' && val !== null && !Array.isArray(val)
    ? (val as UnknownRecord)
    : null;
}

function unwrapArray(raw: unknown, candidateKeys: string[]): unknown[] {
  if (Array.isArray(raw)) return raw;
  const obj = asRecord(raw);
  if (!obj) return [];
  for (const key of candidateKeys) {
    if (Array.isArray(obj[key])) return obj[key] as unknown[];
  }
  return [];
}

function pick<T>(obj: UnknownRecord, ...keys: string[]): T | undefined {
  for (const key of keys) {
    if (obj[key] !== undefined) return obj[key] as T;
  }
  return undefined;
}

/**
 * Maps raw backend device payloads (supporting snake_case or camelCase)
 * into internal Device objects and validates with Zod.
 */
export function mapDevicesPayload(raw: unknown): {
  devices: Device[];
  diagnostics: ValidationDiagnostic[];
} {
  const arr = unwrapArray(raw, ['devices', 'data', 'items']);
  const mapped = arr.map((item) => {
    const o = asRecord(item);
    if (!o) return item;
    return {
      deviceId: pick(o, 'deviceId', 'device_id', 'id'),
      name: pick(o, 'name', 'device_name', 'label'),
      stationId: pick(o, 'stationId', 'station_id'),
      status: pick(o, 'status', 'device_status') ?? 'unknown',
      lastSeenAt: pick(o, 'lastSeenAt', 'last_seen_at') ?? null,
      firmware: pick(o, 'firmware', 'fw_version'),
      rssiDbm: pick(o, 'rssiDbm', 'rssi_dbm', 'rssi'),
      batteryPct: pick(o, 'batteryPct', 'battery_pct', 'battery'),
      expectedIntervalSec: pick(o, 'expectedIntervalSec', 'expected_interval_sec') ?? 60,
    };
  });
  return validateDevices(mapped);
}

/**
 * Maps raw backend sensor registry payloads into internal Sensor objects.
 */
export function mapSensorsPayload(raw: unknown): {
  sensors: Sensor[];
  stations: StationInfo[];
  diagnostics: ValidationDiagnostic[];
} {
  const arr = unwrapArray(raw, ['sensors', 'data', 'items']);
  const mapped = arr.map((item) => {
    const o = asRecord(item);
    if (!o) return item;
    return {
      sensorId: pick(o, 'sensorId', 'sensor_id', 'id'),
      deviceId: pick(o, 'deviceId', 'device_id'),
      stationId: pick(o, 'stationId', 'station_id'),
      name: pick(o, 'name', 'sensor_name', 'label'),
      type: pick(o, 'type', 'metric_type', 'metric'),
      unit: pick(o, 'unit') ?? '',
      installed: pick(o, 'installed', 'is_installed') ?? true,
      expectedIntervalSec: pick(o, 'expectedIntervalSec', 'expected_interval_sec') ?? 60,
      rainfallKind: pick(o, 'rainfallKind', 'rainfall_kind', 'kind'),
      isCumulativeCounter: pick(o, 'isCumulativeCounter', 'is_cumulative_counter'),
    };
  });

  const obj = asRecord(raw);
  const rawStations = obj ? unwrapArray(obj.stations, ['stations']) : [];
  const stations: StationInfo[] = rawStations
    .map((s) => asRecord(s))
    .filter((s): s is UnknownRecord => s !== null)
    .map((s) => ({
      stationId: String(pick(s, 'stationId', 'station_id', 'id') ?? ''),
      name: String(pick(s, 'name', 'station_name') ?? ''),
      location: String(pick(s, 'location') ?? ''),
    }))
    .filter((s) => s.stationId.length > 0);

  const { sensors, diagnostics } = validateSensors(mapped);
  return { sensors, stations, diagnostics };
}

/**
 * Maps raw backend readings payload into validated, deduplicated SensorReading[].
 */
export function mapReadingsPayload(
  raw: unknown,
  config: WeatherConfig,
  nowMs: number = Date.now(),
): {
  readings: SensorReading[];
  uptime24hBySensor: Record<string, { received: number; expected: number }>;
  diagnostics: ValidationDiagnostic[];
} {
  const arr = unwrapArray(raw, ['readings', 'latest', 'data', 'items']);
  const mapped = arr.map((item) => {
    const o = asRecord(item);
    if (!o) return item;
    return {
      sensorId: pick(o, 'sensorId', 'sensor_id'),
      deviceId: pick(o, 'deviceId', 'device_id'),
      stationId: pick(o, 'stationId', 'station_id'),
      type: pick(o, 'type', 'metric_type', 'metric'),
      value: pick(o, 'value', 'val') ?? null,
      unit: pick(o, 'unit') ?? '',
      measuredAt: pick(o, 'measuredAt', 'measured_at', 'timestamp'),
      receivedAt: pick(o, 'receivedAt', 'received_at', 'ingested_at') ?? pick(o, 'measuredAt', 'measured_at'),
      quality: pick(o, 'quality') ?? 'valid',
      deviceStatus: pick(o, 'deviceStatus', 'device_status') ?? 'unknown',
      rainfallKind: pick(o, 'rainfallKind', 'rainfall_kind', 'kind'),
      isCumulativeCounter: pick(o, 'isCumulativeCounter', 'is_cumulative_counter'),
    };
  });

  const obj = asRecord(raw);
  const rawUptime = obj ? asRecord(pick(obj, 'uptime24hBySensor', 'uptime_24h', 'uptime')) : null;
  const uptime24hBySensor: Record<string, { received: number; expected: number }> = {};
  if (rawUptime) {
    for (const [sensorId, val] of Object.entries(rawUptime)) {
      const rec = asRecord(val);
      if (!rec) continue;
      const received = Number(pick(rec, 'received', 'received_count'));
      const expected = Number(pick(rec, 'expected', 'expected_count'));
      if (Number.isFinite(received) && Number.isFinite(expected) && expected > 0) {
        uptime24hBySensor[sensorId] = { received, expected };
      }
    }
  }

  const { readings, diagnostics } = validateAndDedupeReadings(mapped, config, nowMs);
  return { readings, uptime24hBySensor, diagnostics };
}

/**
 * Maps server-aggregated historical buckets or raw readings returned by the history endpoint.
 */
export function mapHistoryPayload(
  raw: unknown,
  query: HistoryQuery,
): HistorySeries[] {
  const obj = asRecord(raw);
  const rawSeries = unwrapArray(raw, ['series', 'data', 'items']);
  if (!obj && rawSeries.length === 0) return [];

  return rawSeries
    .map((item) => asRecord(item))
    .filter((s): s is UnknownRecord => s !== null)
    .map((s): HistorySeries | null => {
      const sensorId = String(pick(s, 'sensorId', 'sensor_id') ?? '');
      const type = pick<MetricType>(s, 'type', 'metric_type');
      const unit = String(pick(s, 'unit') ?? '');
      if (!sensorId || !type) return null;

      const rawBuckets = unwrapArray(s, ['buckets', 'points', 'data']);
      const buckets: HistoryBucket[] = rawBuckets
        .map((b) => asRecord(b))
        .filter((b): b is UnknownRecord => b !== null)
        .map((b) => {
          const start = String(pick(b, 'bucketStart', 'bucket_start', 'start') ?? '');
          const end = String(pick(b, 'bucketEnd', 'bucket_end', 'end') ?? start);
          const ms = Date.parse(start);
          const label =
            String(pick(b, 'label') ?? '') ||
            (Number.isFinite(ms)
              ? new Intl.DateTimeFormat('en-IN', {
                  timeZone: query.timezone,
                  month: 'short',
                  day: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false,
                }).format(new Date(ms))
              : start);

          const toNullableNum = (v: unknown): number | null =>
            typeof v === 'number' && Number.isFinite(v) ? v : null;

          return {
            bucketStart: start,
            bucketEnd: end,
            label,
            sampleCount: Number(pick(b, 'sampleCount', 'sample_count', 'count') ?? 0),
            expectedSamples: Number(pick(b, 'expectedSamples', 'expected_samples') ?? 1),
            incomplete: Boolean(pick(b, 'incomplete') ?? false),
            avg: toNullableNum(pick(b, 'avg', 'mean')),
            min: toNullableNum(pick(b, 'min')),
            max: toNullableNum(pick(b, 'max')),
            maxGust: toNullableNum(pick(b, 'maxGust', 'max_gust')),
            circularMeanDeg: toNullableNum(pick(b, 'circularMeanDeg', 'circular_mean_deg')),
            sum: toNullableNum(pick(b, 'sum')),
            resetDetected: Boolean(pick(b, 'resetDetected', 'reset_detected') ?? false),
          };
        });

      const method =
        pick<HistorySeries['aggregationMethod']>(s, 'aggregationMethod', 'aggregation_method') ??
        (type === 'wind_direction'
          ? 'circular_mean'
          : type === 'wind_speed'
            ? 'avg_max_gust'
            : type === 'rainfall'
              ? 'sum'
              : 'avg_min_max');

      return {
        sensorId,
        type,
        unit,
        rainfallKind: pick(s, 'rainfallKind', 'rainfall_kind'),
        aggregationMethod: method,
        buckets,
      };
    })
    .filter((x): x is HistorySeries => x !== null);
}
