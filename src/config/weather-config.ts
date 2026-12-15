import type { DataMode, MetricType } from '@/types/weather';

export interface PlausibleRange {
  min: number;
  max: number;
  expectedUnits: string[];
}

export interface WeatherConfig {
  dataMode: DataMode;
  apiBaseUrl: string;
  stationId?: string;
  timezone: string;
  streamEnabled: boolean;
  pollIntervalMs: number;
  staleMultiplier: number;
  offlineMultiplier: number;
  maxHistoryDays: number;
  futureClockSkewToleranceSec: number;
  minPlausibleYear: number;
  rainNoiseThresholdMmPerH: number;
  heavyRainThresholdMmPerH: number;
  rainfallDashboardUrl: string | null;
  endpoints: {
    devices: string;
    sensors: string;
    latest: string;
    history: string;
    stream: string;
    prediction?: string;
  };
  plausibleRanges: Record<MetricType, PlausibleRange>;
}

function parsePositiveNumber(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseNonNegativeNumber(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function parseBoolean(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined || raw === '') return fallback;
  return raw.toLowerCase() === 'true' || raw === '1';
}

function parseDataMode(raw: string | undefined): DataMode {
  // Default MUST be 'live' per requirement 1.4.
  if (raw?.toLowerCase() === 'demo') return 'demo';
  return 'live';
}

function normalizeBaseUrl(raw: string | undefined): string {
  if (!raw) return '';
  return raw.trim().replace(/\/+$/, '');
}

function normalizePath(raw: string | undefined, fallback: string): string {
  const val = raw?.trim();
  if (!val) return fallback;
  return val.startsWith('/') ? val : `/${val}`;
}

function parseExternalHttpUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

function normalizeTimezone(raw: string | undefined): string {
  const candidate = raw?.trim();
  if (!candidate) return 'Asia/Kolkata';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    return 'Asia/Kolkata';
  }
}

export function getWeatherConfig(): WeatherConfig {
  return {
    dataMode: parseDataMode(process.env.NEXT_PUBLIC_DATA_MODE),
    apiBaseUrl: normalizeBaseUrl(process.env.NEXT_PUBLIC_API_BASE_URL),
    stationId: process.env.NEXT_PUBLIC_STATION_ID?.trim() || undefined,
    timezone: normalizeTimezone(process.env.NEXT_PUBLIC_TIMEZONE),
    streamEnabled: parseBoolean(process.env.NEXT_PUBLIC_STREAM_ENABLED, true),
    pollIntervalMs: parsePositiveNumber(process.env.NEXT_PUBLIC_POLL_INTERVAL_MS, 15000),
    staleMultiplier: parsePositiveNumber(process.env.NEXT_PUBLIC_STALE_MULTIPLIER, 2),
    offlineMultiplier: parsePositiveNumber(process.env.NEXT_PUBLIC_OFFLINE_MULTIPLIER, 5),
    maxHistoryDays: 90,
    futureClockSkewToleranceSec: 60,
    minPlausibleYear: 2020,
    rainNoiseThresholdMmPerH: parseNonNegativeNumber(
      process.env.NEXT_PUBLIC_RAIN_NOISE_THRESHOLD_MM_H,
      0.1,
    ),
    heavyRainThresholdMmPerH: parsePositiveNumber(
      process.env.NEXT_PUBLIC_HEAVY_RAIN_THRESHOLD_MM_H,
      7.6,
    ),
    rainfallDashboardUrl: parseExternalHttpUrl(
      process.env.NEXT_PUBLIC_RAINFALL_DASHBOARD_URL,
    ),
    endpoints: {
      devices: normalizePath(process.env.NEXT_PUBLIC_PATH_DEVICES, '/api/v1/devices'),
      sensors: normalizePath(process.env.NEXT_PUBLIC_PATH_SENSORS, '/api/v1/sensors'),
      latest: normalizePath(process.env.NEXT_PUBLIC_PATH_LATEST, '/api/v1/readings/latest'),
      history: normalizePath(process.env.NEXT_PUBLIC_PATH_HISTORY, '/api/v1/readings/history'),
      stream: normalizePath(process.env.NEXT_PUBLIC_PATH_STREAM, '/api/v1/readings/stream'),
      prediction: process.env.NEXT_PUBLIC_PATH_PREDICTION?.trim()
        ? normalizePath(process.env.NEXT_PUBLIC_PATH_PREDICTION, '')
        : undefined,
    },
    plausibleRanges: {
      temperature: { min: -10, max: 60, expectedUnits: ['°C', 'C'] },
      humidity: { min: 0, max: 100, expectedUnits: ['%'] },
      rainfall: { min: 0, max: 10000, expectedUnits: ['mm', 'mm/h'] },
      wind_speed: { min: 0, max: 250, expectedUnits: ['km/h'] },
      wind_direction: { min: 0, max: 360, expectedUnits: ['°', 'deg'] },
      pressure: { min: 850, max: 1100, expectedUnits: ['hPa'] },
      uv_index: { min: 0, max: 16, expectedUnits: ['UV', 'index', ''] },
    },
  };
}
