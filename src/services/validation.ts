import { z } from 'zod';
import type { WeatherConfig } from '@/config/weather-config';
import type {
  Device,
  MetricType,
  Quality,
  Sensor,
  SensorReading,
  ValidationDiagnostic,
} from '@/types/weather';

export const metricTypeSchema = z.enum([
  'temperature',
  'humidity',
  'rainfall',
  'wind_speed',
  'wind_direction',
  'pressure',
  'uv_index',
]);

export const qualitySchema = z.enum(['valid', 'suspect', 'invalid']);
export const deviceStatusSchema = z.enum(['online', 'offline', 'unknown']);
export const rainfallKindSchema = z.enum(['rate_mm_per_h', 'accumulation_mm']);

export const deviceSchema = z.object({
  deviceId: z.string().min(1),
  name: z.string().min(1),
  stationId: z.string().min(1).optional(),
  status: deviceStatusSchema,
  lastSeenAt: z.string().nullable(),
  firmware: z.string().optional(),
  rssiDbm: z.number().finite().optional(),
  batteryPct: z.number().finite().min(0).max(100).optional(),
  expectedIntervalSec: z.number().finite().positive(),
});

export const sensorSchema = z.object({
  sensorId: z.string().min(1),
  deviceId: z.string().min(1),
  stationId: z.string().min(1).optional(),
  name: z.string().min(1),
  type: metricTypeSchema,
  unit: z.string(),
  installed: z.boolean(),
  expectedIntervalSec: z.number().finite().positive(),
  rainfallKind: rainfallKindSchema.optional(),
  isCumulativeCounter: z.boolean().optional(),
});

export const sensorReadingSchema = z.object({
  sensorId: z.string().min(1),
  deviceId: z.string().min(1).optional(),
  stationId: z.string().min(1).optional(),
  type: metricTypeSchema,
  value: z.number().finite().nullable(),
  unit: z.string(),
  measuredAt: z.string().min(1),
  receivedAt: z.string().min(1),
  quality: qualitySchema,
  deviceStatus: deviceStatusSchema,
  rainfallKind: rainfallKindSchema.optional(),
  isCumulativeCounter: z.boolean().optional(),
  validationIssue: z.string().optional(),
});

export interface ReadingValidationResult {
  accepted: boolean;
  reading?: SensorReading;
  diagnostics: ValidationDiagnostic[];
}

function isValidIsoTimestamp(iso: string): number | null {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

function isUnitExpected(
  type: MetricType,
  unit: string,
  config: WeatherConfig,
  rainfallKind?: 'rate_mm_per_h' | 'accumulation_mm',
): boolean {
  if (type === 'rainfall' && rainfallKind) {
    if (rainfallKind === 'rate_mm_per_h') return unit === 'mm/h';
    if (rainfallKind === 'accumulation_mm') return unit === 'mm';
  }
  return config.plausibleRanges[type].expectedUnits.includes(unit);
}

/**
 * Validates an incoming reading against schema, timestamp sanity, unit check,
 * and plausible physical range. Never clamps or coerces invalid/missing values to 0.
 */
export function validateSensorReading(
  raw: unknown,
  config: WeatherConfig,
  nowMs: number = Date.now(),
  logWarning: boolean = true,
): ReadingValidationResult {
  const diagnostics: ValidationDiagnostic[] = [];
  const nowIso = new Date(nowMs).toISOString();

  const parsed = sensorReadingSchema.safeParse(raw);
  if (!parsed.success) {
    const msg = `Malformed sensor reading payload: ${parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ')}`;
    const diag: ValidationDiagnostic = {
      code: 'schema_invalid',
      message: msg,
      timestamp: nowIso,
    };
    diagnostics.push(diag);
    if (logWarning && typeof console !== 'undefined') {
      console.warn('[weather-validation]', msg);
    }
    return { accepted: false, diagnostics };
  }

  const reading: SensorReading = { ...parsed.data };
  const measuredMs = isValidIsoTimestamp(reading.measuredAt);
  const receivedMs = isValidIsoTimestamp(reading.receivedAt);

  if (measuredMs === null || receivedMs === null) {
    const msg = `Invalid ISO timestamp on sensor ${reading.sensorId} (measuredAt=${reading.measuredAt}, receivedAt=${reading.receivedAt})`;
    diagnostics.push({
      sensorId: reading.sensorId,
      measuredAt: reading.measuredAt,
      code: 'timestamp_invalid',
      message: msg,
      timestamp: nowIso,
    });
    if (logWarning && typeof console !== 'undefined') {
      console.warn('[weather-validation]', msg);
    }
    return { accepted: false, diagnostics };
  }

  const minMs = Date.UTC(config.minPlausibleYear, 0, 1);
  const maxAllowedMs = nowMs + config.futureClockSkewToleranceSec * 1000;

  if (measuredMs < minMs || measuredMs > maxAllowedMs) {
    const reason =
      measuredMs < minMs
        ? `Implausible historical timestamp (${reading.measuredAt})`
        : `Future timestamp beyond clock skew tolerance (${reading.measuredAt})`;
    diagnostics.push({
      sensorId: reading.sensorId,
      measuredAt: reading.measuredAt,
      code: 'timestamp_invalid',
      message: reason,
      timestamp: nowIso,
    });
    if (logWarning && typeof console !== 'undefined') {
      console.warn('[weather-validation]', reason);
    }
    return { accepted: false, diagnostics };
  }

  // Canonicalize ISO UTC format
  reading.measuredAt = new Date(measuredMs).toISOString();
  reading.receivedAt = new Date(receivedMs).toISOString();

  const issues: string[] = [];
  let quality: Quality = reading.quality;

  // Unit check: flag unexpected units, never silently convert
  if (!isUnitExpected(reading.type, reading.unit, config, reading.rainfallKind)) {
    const expected =
      reading.type === 'rainfall' && reading.rainfallKind === 'rate_mm_per_h'
        ? 'mm/h'
        : reading.type === 'rainfall' && reading.rainfallKind === 'accumulation_mm'
          ? 'mm'
          : config.plausibleRanges[reading.type].expectedUnits.join(' | ');
    const msg = `Unexpected unit "${reading.unit}" for ${reading.type} (expected ${expected})`;
    issues.push(msg);
    diagnostics.push({
      sensorId: reading.sensorId,
      measuredAt: reading.measuredAt,
      code: 'unexpected_unit',
      message: msg,
      timestamp: nowIso,
    });
    if (quality === 'valid') {
      quality = 'suspect';
    }
  }

  // Plausible range check when value is non-null (null stays null!)
  if (reading.value !== null) {
    const range = config.plausibleRanges[reading.type];
    if (reading.value < range.min || reading.value > range.max) {
      const msg = `Out-of-range value ${reading.value} ${reading.unit} for ${reading.type} (expected ${range.min}..${range.max})`;
      issues.push(msg);
      diagnostics.push({
        sensorId: reading.sensorId,
        measuredAt: reading.measuredAt,
        code: 'out_of_range',
        message: msg,
        timestamp: nowIso,
      });
      quality = 'invalid';
    }
  }

  reading.quality = quality;
  if (issues.length > 0) {
    reading.validationIssue = issues.join('; ');
  }

  return {
    accepted: true,
    reading,
    diagnostics,
  };
}

export function validateDevices(rawList: unknown[]): {
  devices: Device[];
  diagnostics: ValidationDiagnostic[];
} {
  const devices: Device[] = [];
  const diagnostics: ValidationDiagnostic[] = [];
  const nowIso = new Date().toISOString();

  for (const item of rawList) {
    const parsed = deviceSchema.safeParse(item);
    if (!parsed.success) {
      diagnostics.push({
        code: 'schema_invalid',
        message: `Malformed device payload: ${parsed.error.issues.map((i) => i.message).join('; ')}`,
        timestamp: nowIso,
      });
      continue;
    }
    devices.push(parsed.data);
  }
  return { devices, diagnostics };
}

export function validateSensors(rawList: unknown[]): {
  sensors: Sensor[];
  diagnostics: ValidationDiagnostic[];
} {
  const sensors: Sensor[] = [];
  const diagnostics: ValidationDiagnostic[] = [];
  const nowIso = new Date().toISOString();

  for (const item of rawList) {
    const parsed = sensorSchema.safeParse(item);
    if (!parsed.success) {
      diagnostics.push({
        code: 'schema_invalid',
        message: `Malformed sensor payload: ${parsed.error.issues.map((i) => i.message).join('; ')}`,
        timestamp: nowIso,
      });
      continue;
    }
    sensors.push(parsed.data);
  }
  return { sensors, diagnostics };
}

/**
 * Validates, deduplicates by (sensorId, measuredAt), and sorts readings ascending by measuredAt.
 * When duplicates arrive, keeps the record with the newest receivedAt timestamp.
 */
export function validateAndDedupeReadings(
  rawReadings: unknown[],
  config: WeatherConfig,
  nowMs: number = Date.now(),
  logWarnings: boolean = true,
): {
  readings: SensorReading[];
  diagnostics: ValidationDiagnostic[];
} {
  const diagnostics: ValidationDiagnostic[] = [];
  const deduped = new Map<string, SensorReading>();
  const nowIso = new Date(nowMs).toISOString();

  for (const raw of rawReadings) {
    const res = validateSensorReading(raw, config, nowMs, logWarnings);
    diagnostics.push(...res.diagnostics);
    if (!res.accepted || !res.reading) continue;

    const r = res.reading;
    const key = `${r.sensorId}::${Date.parse(r.measuredAt)}`;
    const existing = deduped.get(key);
    if (existing) {
      const existingReceived = Date.parse(existing.receivedAt);
      const nextReceived = Date.parse(r.receivedAt);
      if (nextReceived >= existingReceived) {
        deduped.set(key, r);
      }
      diagnostics.push({
        sensorId: r.sensorId,
        measuredAt: r.measuredAt,
        code: 'duplicate_dropped',
        message: `Duplicate reading deduped for ${r.sensorId} at ${r.measuredAt}`,
        timestamp: nowIso,
      });
    } else {
      deduped.set(key, r);
    }
  }

  const readings = Array.from(deduped.values()).sort(
    (a, b) => Date.parse(a.measuredAt) - Date.parse(b.measuredAt),
  );

  return { readings, diagnostics };
}
