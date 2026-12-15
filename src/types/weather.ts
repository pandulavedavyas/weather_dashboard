export type MetricType =
  | 'temperature'
  | 'humidity'
  | 'rainfall'
  | 'wind_speed'
  | 'wind_direction'
  | 'pressure'
  | 'uv_index';

export type Quality = 'valid' | 'suspect' | 'invalid';

export type DeviceStatus = 'online' | 'offline' | 'unknown';

export type DataMode = 'demo' | 'live';

export type RainfallKind = 'rate_mm_per_h' | 'accumulation_mm';

export type BackendConnectionStatus =
  | 'connected'
  | 'reconnecting'
  | 'unreachable'
  | 'not_configured'
  | 'demo';

export type FreshnessStatus = 'fresh' | 'stale' | 'offline' | 'no_data';

export interface Device {
  deviceId: string;
  name: string;
  stationId?: string;
  status: DeviceStatus;
  lastSeenAt: string | null; // ISO-8601 UTC
  firmware?: string;
  rssiDbm?: number;
  batteryPct?: number;
  expectedIntervalSec: number;
}

export interface Sensor {
  sensorId: string;
  deviceId: string;
  stationId?: string;
  name: string;
  type: MetricType;
  unit: string;
  installed: boolean;
  expectedIntervalSec: number;
  rainfallKind?: RainfallKind;
  isCumulativeCounter?: boolean;
}

export interface SensorReading {
  sensorId: string;
  deviceId?: string;
  stationId?: string;
  type: MetricType;
  value: number | null; // null = missing, never 0
  unit: string;
  measuredAt: string; // device/measurement time, ISO-8601 UTC
  receivedAt: string; // server receive time, ISO-8601 UTC
  quality: Quality;
  deviceStatus: DeviceStatus;
  rainfallKind?: RainfallKind;
  isCumulativeCounter?: boolean;
  validationIssue?: string;
}

export interface StationInfo {
  stationId: string;
  name: string;
  location: string;
}

export type HistoryRangePreset = 'hourly' | 'daily' | 'weekly' | 'monthly' | 'custom';

export type HistoryBucketGranularity = '5m' | '15m' | '1h' | '1d' | '1w';

export interface HistoryQuery {
  stationId?: string;
  sensorId?: string;
  metric?: MetricType;
  rainfallKind?: RainfallKind;
  preset: HistoryRangePreset;
  fromIso: string; // ISO-8601 UTC
  toIso: string;   // ISO-8601 UTC
  granularity: HistoryBucketGranularity;
  timezone: string;
}

export interface HistoryBucket {
  bucketStart: string; // ISO-8601 UTC
  bucketEnd: string;   // ISO-8601 UTC
  label: string;       // Formatted in configured timezone
  sampleCount: number;
  expectedSamples: number;
  incomplete: boolean;
  // Standard scalar metrics (temperature, humidity, pressure, uv_index)
  avg: number | null;
  min: number | null;
  max: number | null;
  // Wind speed specifics (uses avg + maxGust)
  maxGust?: number | null;
  // Wind direction specifics (circular mean in degrees 0..360)
  circularMeanDeg?: number | null;
  // Rainfall specifics (sum per bucket in mm, or avg rate in mm/h)
  sum?: number | null;
  resetDetected?: boolean;
}

export interface HistorySeries {
  sensorId: string;
  type: MetricType;
  unit: string;
  rainfallKind?: RainfallKind;
  aggregationMethod: 'avg_min_max' | 'avg_max_gust' | 'circular_mean' | 'sum';
  buckets: HistoryBucket[];
}

export interface WindRoseBin {
  compass: string; // 16-point compass (N, NNE, NE, ...)
  centerDeg: number;
  count: number;
  percentage: number;
}

export interface RainfallMonthlyDay {
  dateKey: string; // YYYY-MM-DD in configured timezone
  label: string;
  totalMm: number | null;
  incomplete: boolean;
  resetDetected: boolean;
}

export interface RainfallAnalytics {
  liveRateMmPerH: number | null;
  liveRateMeasuredAt: string | null;
  liveRateQuality: Quality | null;
  liveRateReason?: string;

  dailyAccumulatedMm: number | null;
  dailyIncomplete: boolean;
  dailyResetCount: number;
  dailyMeasuredAt: string | null;

  thisWeekMm: number | null;
  thisWeekIncomplete: boolean;
  previousWeekMm: number | null;
  previousWeekIncomplete: boolean;

  monthlyTotalMm: number | null;
  monthlyIncomplete: boolean;
  monthlyRainyDays: number;
  monthlyMaxDailyMm: number | null;
  monthlyMaxDailyDate: string | null;
  dailyTrend: RainfallMonthlyDay[];
}

export interface SensorHealthSummary {
  sensor: Sensor;
  device?: Device;
  freshness: FreshnessStatus;
  ageSeconds: number | null;
  lastCommunicationAt: string | null;
  latestReading: SensorReading | null;
  uptime24hPct: number | null;
  received24hCount: number;
  expected24hCount: number;
}

export interface ValidationDiagnostic {
  sensorId?: string;
  measuredAt?: string;
  code: 'schema_invalid' | 'out_of_range' | 'unexpected_unit' | 'timestamp_invalid' | 'duplicate_dropped';
  message: string;
  timestamp: string;
}

export interface WeatherSnapshot {
  devices: Device[];
  sensors: Sensor[];
  latestReadings: Record<string, SensorReading>; // keyed by sensorId
  uptime24hBySensor: Record<string, { received: number; expected: number }>;
  stations: StationInfo[];
  fetchedAt: string; // ISO-8601 UTC
  diagnostics: ValidationDiagnostic[];
}

export type DemoScenario =
  | 'normal'
  | 'light_rain'
  | 'rain_active'
  | 'heavy_rain'
  | 'snow'
  | 'stale'
  | 'partial_offline'
  | 'partial_sensors'
  | 'single_sensor'
  | 'counter_reset_gaps'
  | 'backend_unreachable'
  | 'empty'
  | 'error'
  | 'loading';

export type WeatherEffectKind =
  | 'sunny'
  | 'cloudy'
  | 'snow'
  | 'light_rain'
  | 'moderate_rain'
  | 'heavy_rain'
  | 'unavailable';

export interface WeatherEffectState {
  kind: WeatherEffectKind;
  intensityLabel: string;
  rainfallRateMmPerH: number | null;
  temperatureC: number | null;
  rainParticleCount: number;
}

export type RainDetectionStatus = 'no_rain' | 'rain_detected' | 'unavailable';

export interface RainDetectionResult {
  status: RainDetectionStatus;
  isHeavyRain: boolean;
  label: string;
  reason: string;
  rateMmPerH: number | null;
  dailyAccumulatedMm: number | null;
  dailyIncomplete: boolean;
  measuredAt: string | null;
  freshness: FreshnessStatus;
}

export type WeatherVisualKind =
  | 'heavy_rain'
  | 'rainy'
  | 'cloudy'
  | 'clear_sunny'
  | 'cool'
  | 'warm'
  | 'hot'
  | 'unavailable';

export interface WeatherVisual {
  kind: WeatherVisualKind;
  label: string;
  imagePath: string | null;
  altText: string;
}

export interface RainPrediction {
  rainProbabilityPct: number | null;
  expectedRainfallMm: number | null;
  timeWindowStart: string;
  timeWindowEnd: string;
  generatedAt: string;
  confidencePct?: number | null;
  modelName?: string;
}

export interface RainPredictionState {
  configured: boolean;
  predictions: RainPrediction[];
  message: string;
}

export type RainfallRangePreset = '24h' | '7d' | '30d' | 'monthly' | 'custom';

export type HumidityRangePreset = '24h' | '7d' | '30d';
