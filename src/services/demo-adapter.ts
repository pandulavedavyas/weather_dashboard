import type { WeatherConfig } from '@/config/weather-config';
import type {
  DemoScenario,
  HistoryQuery,
  HistorySeries,
  RainPredictionState,
  RainfallAnalytics,
  WeatherSnapshot,
  WindRoseBin,
} from '@/types/weather';
import type { StreamHandlers, WeatherDataSource } from '@/services/weather-data-source';
import {
  aggregateReadingsToHistory,
  computeRainfallAnalytics,
  computeWindRose,
} from '@/services/aggregation';
import { buildDemoSnapshot, DEMO_REFERENCE_NOW_MS } from '@/services/demo-fixtures';

export class DemoAdapter implements WeatherDataSource {
  readonly mode = 'demo' as const;
  private scenario: DemoScenario = 'normal';
  private readonly config: WeatherConfig;

  constructor(config: WeatherConfig) {
    this.config = config;
  }

  isConfigured(): boolean {
    return true;
  }

  getReferenceNowMs(): number {
    return DEMO_REFERENCE_NOW_MS;
  }

  setDemoScenario(scenario: DemoScenario): void {
    this.scenario = scenario;
  }

  getDemoScenario(): DemoScenario {
    return this.scenario;
  }

  async getSnapshot(stationId?: string): Promise<WeatherSnapshot> {
    if (this.scenario === 'error') {
      throw new Error('Simulated demo error: failed to read telemetry snapshot.');
    }
    const { snapshot } = buildDemoSnapshot(this.scenario, this.config, stationId);
    return snapshot;
  }

  async getHistory(query: HistoryQuery): Promise<HistorySeries[]> {
    if (this.scenario === 'error') {
      throw new Error('Simulated demo error: failed to load historical series.');
    }
    const { snapshot, historyReadings } = buildDemoSnapshot(
      this.scenario,
      this.config,
      query.stationId,
    );

    const targetSensors = snapshot.sensors.filter((s) => {
      if (!s.installed) return false;
      if (query.sensorId && s.sensorId !== query.sensorId) return false;
      if (query.metric && s.type !== query.metric) return false;
      if (query.rainfallKind && s.rainfallKind !== query.rainfallKind) return false;
      return true;
    });

    return targetSensors.map((sensor) =>
      aggregateReadingsToHistory(sensor, historyReadings, query),
    );
  }

  async getRainfallAnalytics(stationId?: string): Promise<RainfallAnalytics> {
    const { snapshot, historyReadings } = buildDemoSnapshot(
      this.scenario,
      this.config,
      stationId,
    );

    const rateSensor = snapshot.sensors.find(
      (s) => s.installed && s.type === 'rainfall' && s.rainfallKind === 'rate_mm_per_h',
    );
    const accumSensor = snapshot.sensors.find(
      (s) => s.installed && s.type === 'rainfall' && s.rainfallKind === 'accumulation_mm',
    );

    const latestRateReading = rateSensor ? snapshot.latestReadings[rateSensor.sensorId] : null;
    const accumReadings = accumSensor
      ? historyReadings.filter((r) => r.sensorId === accumSensor.sensorId)
      : [];

    return computeRainfallAnalytics({
      rateSensor,
      latestRateReading,
      accumSensor,
      accumReadings,
      nowMs: DEMO_REFERENCE_NOW_MS,
      timeZone: this.config.timezone,
    });
  }

  async getWindRose(query: HistoryQuery): Promise<WindRoseBin[]> {
    const { snapshot, historyReadings } = buildDemoSnapshot(
      this.scenario,
      this.config,
      query.stationId,
    );
    const windDirSensor = snapshot.sensors.find(
      (s) => s.installed && s.type === 'wind_direction',
    );
    if (!windDirSensor) return computeWindRose([]);

    const fromMs = Date.parse(query.fromIso);
    const toMs = Date.parse(query.toIso);
    const filtered = historyReadings.filter(
      (r) =>
        r.sensorId === windDirSensor.sensorId &&
        Date.parse(r.measuredAt) >= fromMs &&
        Date.parse(r.measuredAt) < toMs,
    );
    return computeWindRose(filtered);
  }

  async getRainPrediction(_stationId?: string): Promise<RainPredictionState> {
    return {
      configured: false,
      predictions: [],
      message: 'Rain prediction unavailable — prediction model not connected',
    };
  }

  subscribeStream(
    _stationId: string | undefined,
    handlers: StreamHandlers,
  ): () => void {
    // Never tick fake real-time values in demo mode
    if (this.scenario === 'backend_unreachable') {
      handlers.onConnectionChange('unreachable');
    } else {
      handlers.onConnectionChange('connected');
    }
    return () => {
      // No-op cleanup
    };
  }
}
