import type { WeatherConfig } from '@/config/weather-config';
import type {
  HistoryQuery,
  HistorySeries,
  RainPredictionState,
  RainfallAnalytics,
  SensorReading,
  WeatherSnapshot,
  WindRoseBin,
} from '@/types/weather';
import type { StreamHandlers, WeatherDataSource } from '@/services/weather-data-source';
import {
  aggregateReadingsToHistory,
  computeRainfallAnalytics,
  computeWindRose,
} from '@/services/aggregation';
import {
  mapDevicesPayload,
  mapHistoryPayload,
  mapReadingsPayload,
  mapSensorsPayload,
} from '@/services/mapper';
import { validateSensorReading } from '@/services/validation';

export class BackendNotConfiguredError extends Error {
  constructor() {
    super('Backend API base URL is not configured.');
    this.name = 'BackendNotConfiguredError';
  }
}

export class HttpAdapter implements WeatherDataSource {
  readonly mode = 'live' as const;
  private readonly config: WeatherConfig;

  constructor(config: WeatherConfig) {
    this.config = config;
  }

  isConfigured(): boolean {
    return Boolean(this.config.apiBaseUrl);
  }

  getReferenceNowMs(): number {
    return Date.now();
  }

  private buildUrl(path: string, params?: Record<string, string | undefined>): string {
    if (!this.isConfigured()) {
      throw new BackendNotConfiguredError();
    }
    const url = new URL(`${this.config.apiBaseUrl}${path}`);
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== '') {
          url.searchParams.set(k, v);
        }
      }
    }
    return url.toString();
  }

  private async fetchJson(url: string, signal?: AbortSignal): Promise<unknown> {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!res.ok) {
      throw new Error(`Backend responded with HTTP ${res.status} for ${url}`);
    }
    return res.json();
  }

  async getSnapshot(stationId?: string): Promise<WeatherSnapshot> {
    if (!this.isConfigured()) {
      throw new BackendNotConfiguredError();
    }
    const activeStation = stationId ?? this.config.stationId;
    const nowMs = Date.now();

    const [devicesRaw, sensorsRaw, latestRaw] = await Promise.all([
      this.fetchJson(this.buildUrl(this.config.endpoints.devices, { stationId: activeStation })),
      this.fetchJson(this.buildUrl(this.config.endpoints.sensors, { stationId: activeStation })),
      this.fetchJson(this.buildUrl(this.config.endpoints.latest, { stationId: activeStation })),
    ]);

    const mappedDevices = mapDevicesPayload(devicesRaw);
    const mappedSensors = mapSensorsPayload(sensorsRaw);
    const mappedReadings = mapReadingsPayload(latestRaw, this.config, nowMs);

    const latestReadings: Record<string, SensorReading> = {};
    for (const r of mappedReadings.readings) {
      latestReadings[r.sensorId] = r;
    }

    return {
      devices: mappedDevices.devices,
      sensors: mappedSensors.sensors,
      latestReadings,
      uptime24hBySensor: mappedReadings.uptime24hBySensor,
      stations: mappedSensors.stations,
      fetchedAt: new Date(nowMs).toISOString(),
      diagnostics: [
        ...mappedDevices.diagnostics,
        ...mappedSensors.diagnostics,
        ...mappedReadings.diagnostics,
      ],
    };
  }

  async getHistory(query: HistoryQuery): Promise<HistorySeries[]> {
    if (!this.isConfigured()) {
      throw new BackendNotConfiguredError();
    }

    const fromMs = Date.parse(query.fromIso);
    const toMs = Date.parse(query.toIso);
    const maxSpanMs = this.config.maxHistoryDays * 86_400_000;
    const clampedFromIso =
      toMs - fromMs > maxSpanMs ? new Date(toMs - maxSpanMs).toISOString() : query.fromIso;

    const url = this.buildUrl(this.config.endpoints.history, {
      stationId: query.stationId ?? this.config.stationId,
      sensorId: query.sensorId,
      metric: query.metric,
      rainfallKind: query.rainfallKind,
      from: clampedFromIso,
      to: query.toIso,
      granularity: query.granularity,
      timezone: query.timezone,
    });

    const raw = await this.fetchJson(url);
    const preAggregated = mapHistoryPayload(raw, { ...query, fromIso: clampedFromIso });
    if (preAggregated.length > 0) {
      return preAggregated;
    }

    // Fallback if backend returned raw readings array
    const snapshot = await this.getSnapshot(query.stationId);
    const { readings } = mapReadingsPayload(raw, this.config, Date.now());
    const targetSensors = snapshot.sensors.filter((s) => {
      if (!s.installed) return false;
      if (query.sensorId && s.sensorId !== query.sensorId) return false;
      if (query.metric && s.type !== query.metric) return false;
      return true;
    });
    return targetSensors.map((sensor) =>
      aggregateReadingsToHistory(sensor, readings, { ...query, fromIso: clampedFromIso }),
    );
  }

  async getRainfallAnalytics(stationId?: string): Promise<RainfallAnalytics> {
    if (!this.isConfigured()) {
      throw new BackendNotConfiguredError();
    }

    const nowMs = Date.now();
    const fromIso = new Date(nowMs - 31 * 86_400_000).toISOString();
    const toIso = new Date(nowMs).toISOString();

    const [snapshot, rawAccum] = await Promise.all([
      this.getSnapshot(stationId),
      this.fetchJson(
        this.buildUrl(this.config.endpoints.history, {
          stationId: stationId ?? this.config.stationId,
          metric: 'rainfall',
          rainfallKind: 'accumulation_mm',
          from: fromIso,
          to: toIso,
          granularity: '5m',
          timezone: this.config.timezone,
        }),
      ),
    ]);

    const rateSensor = snapshot.sensors.find(
      (s) => s.installed && s.type === 'rainfall' && s.rainfallKind === 'rate_mm_per_h',
    );
    const accumSensor = snapshot.sensors.find(
      (s) => s.installed && s.type === 'rainfall' && s.rainfallKind === 'accumulation_mm',
    );
    const latestRateReading = rateSensor ? snapshot.latestReadings[rateSensor.sensorId] : null;
    const { readings: accumReadings } = mapReadingsPayload(rawAccum, this.config, nowMs);

    return computeRainfallAnalytics({
      rateSensor,
      latestRateReading,
      accumSensor,
      accumReadings: accumSensor
        ? accumReadings.filter((r) => r.sensorId === accumSensor.sensorId)
        : [],
      nowMs,
      timeZone: this.config.timezone,
    });
  }

  async getWindRose(query: HistoryQuery): Promise<WindRoseBin[]> {
    if (!this.isConfigured()) {
      throw new BackendNotConfiguredError();
    }
    const url = this.buildUrl(this.config.endpoints.history, {
      stationId: query.stationId ?? this.config.stationId,
      metric: 'wind_direction',
      from: query.fromIso,
      to: query.toIso,
      granularity: '15m',
      timezone: query.timezone,
    });
    const raw = await this.fetchJson(url);
    const { readings } = mapReadingsPayload(raw, this.config, Date.now());
    return computeWindRose(readings);
  }

  async getRainPrediction(stationId?: string): Promise<RainPredictionState> {
    if (!this.isConfigured() || !this.config.endpoints.prediction) {
      return {
        configured: false,
        predictions: [],
        message: 'Rain prediction unavailable — prediction model not connected',
      };
    }

    try {
      const url = this.buildUrl(this.config.endpoints.prediction, {
        stationId: stationId ?? this.config.stationId,
      });
      const raw = (await this.fetchJson(url)) as Record<string, unknown> | null;
      const list = Array.isArray(raw?.predictions) ? raw.predictions : [];
      if (list.length === 0) {
        return {
          configured: false,
          predictions: [],
          message: 'Rain prediction unavailable — prediction model not connected',
        };
      }
      return {
        configured: true,
        predictions: list as RainPredictionState['predictions'],
        message: 'Connected to prediction model',
      };
    } catch {
      return {
        configured: false,
        predictions: [],
        message: 'Rain prediction unavailable — prediction model not connected',
      };
    }
  }

  /**
   * Transport order:
   * 1. SSE (EventSource) when NEXT_PUBLIC_STREAM_ENABLED and EventSource available
   * 2. Configurable polling fallback
   * Includes exponential backoff on errors and pauses while tab is hidden.
   */
  subscribeStream(
    stationId: string | undefined,
    handlers: StreamHandlers,
  ): () => void {
    if (!this.isConfigured()) {
      return () => {};
    }

    let disposed = false;
    let eventSource: EventSource | null = null;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const clearTimers = () => {
      if (pollTimer) {
        clearTimeout(pollTimer);
        pollTimer = null;
      }
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const closeStream = () => {
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
    };

    const isHidden = () =>
      typeof document !== 'undefined' && document.visibilityState === 'hidden';

    const schedulePoll = () => {
      if (disposed || isHidden()) return;
      pollTimer = setTimeout(async () => {
        if (disposed || isHidden()) return;
        try {
          const url = this.buildUrl(this.config.endpoints.latest, {
            stationId: stationId ?? this.config.stationId,
          });
          const raw = await this.fetchJson(url);
          const { readings } = mapReadingsPayload(raw, this.config, Date.now());
          attempt = 0;
          handlers.onConnectionChange('connected');
          for (const r of readings) {
            handlers.onReading(r);
          }
        } catch (err) {
          attempt += 1;
          handlers.onConnectionChange(attempt >= 3 ? 'unreachable' : 'reconnecting');
          handlers.onError?.(err instanceof Error ? err : new Error(String(err)));
        } finally {
          if (!disposed && !isHidden()) {
            const backoffMs =
              attempt > 0
                ? Math.min(30_000, this.config.pollIntervalMs * Math.pow(2, attempt - 1))
                : this.config.pollIntervalMs;
            pollTimer = setTimeout(schedulePoll, backoffMs);
          }
        }
      }, this.config.pollIntervalMs);
    };

    const connectSse = () => {
      if (disposed || isHidden()) return;
      if (!this.config.streamEnabled || typeof EventSource === 'undefined') {
        schedulePoll();
        return;
      }

      const url = this.buildUrl(this.config.endpoints.stream, {
        stationId: stationId ?? this.config.stationId,
      });

      try {
        eventSource = new EventSource(url);
        eventSource.onopen = () => {
          attempt = 0;
          handlers.onConnectionChange('connected');
        };
        eventSource.onmessage = (evt) => {
          try {
            const parsed = JSON.parse(evt.data);
            const res = validateSensorReading(parsed, this.config, Date.now());
            if (res.accepted && res.reading) {
              handlers.onReading(res.reading);
            }
          } catch {
            // Malformed stream event ignored and logged
          }
        };
        eventSource.onerror = () => {
          closeStream();
          if (disposed || isHidden()) return;
          attempt += 1;
          handlers.onConnectionChange(attempt >= 3 ? 'unreachable' : 'reconnecting');
          const backoffMs = Math.min(30_000, 1000 * Math.pow(2, attempt));
          reconnectTimer = setTimeout(() => {
            if (attempt >= 3) {
              // Fall back to polling after repeated SSE failures
              schedulePoll();
            } else {
              connectSse();
            }
          }, backoffMs);
        };
      } catch {
        schedulePoll();
      }
    };

    const onVisibilityChange = () => {
      if (disposed) return;
      if (isHidden()) {
        clearTimers();
        closeStream();
      } else {
        attempt = 0;
        connectSse();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    connectSse();

    return () => {
      disposed = true;
      clearTimers();
      closeStream();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }
}
