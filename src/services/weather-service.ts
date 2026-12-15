import { getWeatherConfig, type WeatherConfig } from '@/config/weather-config';
import { getLocalDateKey, getZonedParts, zonedPartsToUtcMs } from '@/services/aggregation';
import { DemoAdapter } from '@/services/demo-adapter';
import { HttpAdapter, BackendNotConfiguredError } from '@/services/http-adapter';
import type { StreamHandlers, WeatherDataSource } from '@/services/weather-data-source';
import {
  buildSensorHealthSummaries,
  computeSensorFreshness,
  degreesToCompass16,
  evaluateRainDetection,
  formatAbsoluteTimestamp,
  formatAgeDuration,
  formatHeaderDate,
  getMissingValueReason,
  getTemperatureTheme,
  selectWeatherEffect,
  selectWeatherVisual,
  type TemperatureTheme,
} from '@/services/freshness';
import type {
  BackendConnectionStatus,
  DataMode,
  DemoScenario,
  Device,
  DeviceStatus,
  FreshnessStatus,
  HistoryBucket,
  HistoryBucketGranularity,
  HistoryQuery,
  HistoryRangePreset,
  HistorySeries,
  HumidityRangePreset,
  MetricType,
  Quality,
  RainDetectionResult,
  RainDetectionStatus,
  RainPrediction,
  RainPredictionState,
  RainfallAnalytics,
  RainfallKind,
  RainfallMonthlyDay,
  RainfallRangePreset,
  Sensor,
  SensorHealthSummary,
  SensorReading,
  StationInfo,
  ValidationDiagnostic,
  WeatherEffectKind,
  WeatherEffectState,
  WeatherSnapshot,
  WeatherVisual,
  WeatherVisualKind,
  WindRoseBin,
} from '@/types/weather';

// Re-export all public types & display helpers so UI components import ONLY from weather-service.ts & hooks
export type {
  BackendConnectionStatus,
  DataMode,
  DemoScenario,
  Device,
  DeviceStatus,
  FreshnessStatus,
  HistoryBucket,
  HistoryBucketGranularity,
  HistoryQuery,
  HistoryRangePreset,
  HistorySeries,
  HumidityRangePreset,
  MetricType,
  Quality,
  RainDetectionResult,
  RainDetectionStatus,
  RainPrediction,
  RainPredictionState,
  RainfallAnalytics,
  RainfallKind,
  RainfallMonthlyDay,
  RainfallRangePreset,
  Sensor,
  SensorHealthSummary,
  SensorReading,
  StationInfo,
  StreamHandlers,
  TemperatureTheme,
  ValidationDiagnostic,
  WeatherConfig,
  WeatherDataSource,
  WeatherEffectKind,
  WeatherEffectState,
  WeatherSnapshot,
  WeatherVisual,
  WeatherVisualKind,
  WindRoseBin,
};

export {
  BackendNotConfiguredError,
  buildSensorHealthSummaries,
  computeSensorFreshness,
  degreesToCompass16,
  evaluateRainDetection,
  formatAbsoluteTimestamp,
  formatAgeDuration,
  formatHeaderDate,
  getLocalDateKey,
  getMissingValueReason,
  getTemperatureTheme,
  selectWeatherEffect,
  selectWeatherVisual,
};

export function createWeatherDataSource(config: WeatherConfig = getWeatherConfig()): WeatherDataSource {
  if (config.dataMode === 'demo') {
    return new DemoAdapter(config);
  }
  return new HttpAdapter(config);
}

class WeatherService {
  readonly config: WeatherConfig;
  private adapter: WeatherDataSource;

  constructor(config: WeatherConfig = getWeatherConfig()) {
    this.config = config;
    this.adapter = createWeatherDataSource(config);
  }

  get mode(): DataMode {
    return this.adapter.mode;
  }

  getConfig(): WeatherConfig {
    return this.config;
  }

  getMode(): DataMode {
    return this.adapter.mode;
  }

  isConfigured(): boolean {
    return this.adapter.isConfigured();
  }

  getInitialConnectionStatus(): BackendConnectionStatus {
    if (this.adapter.mode === 'demo') return 'demo';
    return this.adapter.isConfigured() ? 'connected' : 'not_configured';
  }

  getReferenceNowMs(): number {
    return this.adapter.getReferenceNowMs();
  }

  setDemoScenario(scenario: DemoScenario): void {
    this.adapter.setDemoScenario?.(scenario);
  }

  getDemoScenario(): DemoScenario | undefined {
    return this.adapter.getDemoScenario?.();
  }

  getSnapshot(stationId?: string): Promise<WeatherSnapshot> {
    return this.adapter.getSnapshot(stationId);
  }

  getHistory(query: HistoryQuery): Promise<HistorySeries[]> {
    return this.adapter.getHistory(query);
  }

  getRainfallAnalytics(stationId?: string): Promise<RainfallAnalytics> {
    return this.adapter.getRainfallAnalytics(stationId);
  }

  getWindRose(query: HistoryQuery): Promise<WindRoseBin[]> {
    return this.adapter.getWindRose(query);
  }

  getRainPrediction(stationId?: string): Promise<RainPredictionState> {
    return this.adapter.getRainPrediction(stationId);
  }

  buildHumidityHistoryQuery(params: {
    preset: HumidityRangePreset;
    stationId?: string;
    sensorId?: string;
  }): HistoryQuery {
    const mappedPreset: HistoryRangePreset =
      params.preset === '24h'
        ? 'daily'
        : params.preset === '7d'
          ? 'weekly'
          : 'monthly';

    return this.buildHistoryQuery({
      preset: mappedPreset,
      stationId: params.stationId,
      sensorId: params.sensorId,
      metric: 'humidity',
    });
  }

  buildRainfallHistoryQuery(params: {
    preset: RainfallRangePreset;
    stationId?: string;
    customFromDate?: string;
    customToDate?: string;
  }): HistoryQuery {
    const nowMs = this.getReferenceNowMs();
    const tz = this.config.timezone;

    if (params.preset === 'custom' && params.customFromDate && params.customToDate) {
      return this.buildHistoryQuery({
        preset: 'custom',
        stationId: params.stationId,
        metric: 'rainfall',
        rainfallKind: 'accumulation_mm',
        customFromDate: params.customFromDate,
        customToDate: params.customToDate,
      });
    }

    if (params.preset === 'monthly') {
      const parts = getZonedParts(nowMs, tz);
      const monthStartMs = zonedPartsToUtcMs(
        { year: parts.year, month: parts.month, day: 1, hour: 0, minute: 0, second: 0 },
        tz,
      );
      return {
        stationId: params.stationId,
        metric: 'rainfall',
        rainfallKind: 'accumulation_mm',
        preset: 'monthly',
        fromIso: new Date(monthStartMs).toISOString(),
        toIso: new Date(nowMs).toISOString(),
        granularity: '1d',
        timezone: tz,
      };
    }

    const mappedPreset: HistoryRangePreset =
      params.preset === '24h'
        ? 'daily'
        : params.preset === '7d'
          ? 'weekly'
          : 'monthly';

    return this.buildHistoryQuery({
      preset: mappedPreset,
      stationId: params.stationId,
      metric: 'rainfall',
      rainfallKind: 'accumulation_mm',
    });
  }

  subscribeStream(
    stationId: string | undefined,
    handlers: StreamHandlers,
  ): () => void {
    return this.adapter.subscribeStream(stationId, handlers);
  }

  buildHistoryQuery(params: {
    preset: HistoryRangePreset;
    stationId?: string;
    sensorId?: string;
    metric?: MetricType;
    rainfallKind?: RainfallKind;
    customFromDate?: string; // YYYY-MM-DD
    customToDate?: string;   // YYYY-MM-DD
  }): HistoryQuery {
    const nowMs = this.getReferenceNowMs();
    const tz = this.config.timezone;

    if (params.preset === 'custom' && params.customFromDate && params.customToDate) {
      const fromMs = Date.parse(`${params.customFromDate}T00:00:00Z`);
      const toMs = Math.min(nowMs, Date.parse(`${params.customToDate}T23:59:59Z`));
      const spanDays = Math.max(1, (toMs - fromMs) / 86_400_000);
      const clampedFromMs =
        spanDays > this.config.maxHistoryDays
          ? toMs - this.config.maxHistoryDays * 86_400_000
          : fromMs;
      const granularity: HistoryBucketGranularity =
        spanDays <= 2 ? '15m' : spanDays <= 14 ? '1h' : '1d';

      return {
        stationId: params.stationId,
        sensorId: params.sensorId,
        metric: params.metric,
        rainfallKind: params.rainfallKind,
        preset: 'custom',
        fromIso: new Date(clampedFromMs).toISOString(),
        toIso: new Date(toMs).toISOString(),
        granularity,
        timezone: tz,
      };
    }

    const spanByPreset: Record<Exclude<HistoryRangePreset, 'custom'>, { hours: number; granularity: HistoryBucketGranularity }> = {
      hourly: { hours: 12, granularity: '15m' },
      daily: { hours: 24, granularity: '1h' },
      weekly: { hours: 24 * 7, granularity: '1d' },
      monthly: { hours: 24 * 30, granularity: '1d' },
    };

    const chosen =
      params.preset === 'custom'
        ? spanByPreset.daily
        : spanByPreset[params.preset];

    return {
      stationId: params.stationId,
      sensorId: params.sensorId,
      metric: params.metric,
      rainfallKind: params.rainfallKind,
      preset: params.preset,
      fromIso: new Date(nowMs - chosen.hours * 3_600_000).toISOString(),
      toIso: new Date(nowMs).toISOString(),
      granularity: chosen.granularity,
      timezone: tz,
    };
  }
}

export const weatherService = new WeatherService();

export function getWeatherService(): WeatherService {
  return weatherService;
}
