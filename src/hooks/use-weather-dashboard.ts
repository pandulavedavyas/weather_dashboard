'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackendNotConfiguredError,
  buildSensorHealthSummaries,
  evaluateRainDetection,
  selectWeatherEffect,
  selectWeatherVisual,
  weatherService,
  type BackendConnectionStatus,
  type DemoScenario,
  type HistoryRangePreset,
  type HistorySeries,
  type HumidityRangePreset,
  type RainDetectionResult,
  type RainPredictionState,
  type RainfallAnalytics,
  type RainfallRangePreset,
  type SensorHealthSummary,
  type SensorReading,
  type WeatherEffectState,
  type WeatherSnapshot,
  type WeatherVisual,
  type WindRoseBin,
} from '@/services/weather-service';

export interface UseWeatherDashboardResult {
  mode: 'demo' | 'live';
  isConfigured: boolean;
  timezone: string;
  rainfallDashboardUrl: string | null;
  referenceNowMs: number;
  connectionStatus: BackendConnectionStatus;
  snapshot: WeatherSnapshot | null;
  healthSummaries: SensorHealthSummary[];
  rainDetection: RainDetectionResult;
  weatherVisual: WeatherVisual;
  weatherEffect: WeatherEffectState;
  rainPrediction: RainPredictionState;
  temp24hSeries: HistorySeries | null;
  overviewHourlySeries: HistorySeries[];
  overviewDailySeries: HistorySeries[];
  humiditySeries: HistorySeries | null;
  humidityRangePreset: HumidityRangePreset;
  setHumidityRangePreset: (preset: HumidityRangePreset) => void;
  isHumidityHistoryLoading: boolean;
  historySeries: HistorySeries[];
  windRose: WindRoseBin[];
  rainfallAnalytics: RainfallAnalytics | null;
  rainfallRangePreset: RainfallRangePreset;
  setRainfallRangePreset: (preset: RainfallRangePreset) => void;
  rainfallCustomFromDate: string;
  rainfallCustomToDate: string;
  setRainfallCustomDateRange: (fromDate: string, toDate: string) => void;
  rainfallHistorySeries: HistorySeries | null;
  isRainfallHistoryLoading: boolean;
  isLoading: boolean;
  isHistoryLoading: boolean;
  error: string | null;
  stationId: string | undefined;
  setStationId: (stationId: string | undefined) => void;
  demoScenario: DemoScenario;
  setDemoScenario: (scenario: DemoScenario) => void;
  historyPreset: HistoryRangePreset;
  setHistoryPreset: (preset: HistoryRangePreset) => void;
  customFromDate: string;
  customToDate: string;
  setCustomDateRange: (fromDate: string, toDate: string) => void;
  retry: () => void;
}

export function useWeatherDashboard(): UseWeatherDashboardResult {
  const config = useMemo(() => weatherService.getConfig(), []);
  const mode = weatherService.getMode();
  const isConfigured = weatherService.isConfigured();

  const [stationId, setStationId] = useState<string | undefined>(config.stationId);
  const [demoScenario, setDemoScenarioState] = useState<DemoScenario>('normal');
  const [snapshot, setSnapshot] = useState<WeatherSnapshot | null>(null);
  const [temp24hSeries, setTemp24hSeries] = useState<HistorySeries | null>(null);
  const [overviewHourlySeries, setOverviewHourlySeries] = useState<HistorySeries[]>([]);
  const [overviewDailySeries, setOverviewDailySeries] = useState<HistorySeries[]>([]);
  const [humidityRangePreset, setHumidityRangePreset] = useState<HumidityRangePreset>('24h');
  const [humiditySeries, setHumiditySeries] = useState<HistorySeries | null>(null);
  const [isHumidityHistoryLoading, setIsHumidityHistoryLoading] = useState<boolean>(false);
  const [historySeries, setHistorySeries] = useState<HistorySeries[]>([]);
  const [windRose, setWindRose] = useState<WindRoseBin[]>([]);
  const [rainfallAnalytics, setRainfallAnalytics] = useState<RainfallAnalytics | null>(null);
  const [rainPrediction, setRainPrediction] = useState<RainPredictionState>({
    configured: false,
    predictions: [],
    message: 'Rain prediction unavailable — prediction model not connected',
  });

  const [historyPreset, setHistoryPreset] = useState<HistoryRangePreset>('daily');
  const [customFromDate, setCustomFromDate] = useState<string>('2026-12-05');
  const [customToDate, setCustomToDate] = useState<string>('2026-12-12');

  const [rainfallRangePreset, setRainfallRangePreset] = useState<RainfallRangePreset>('7d');
  const [rainfallCustomFromDate, setRainfallCustomFromDate] = useState<string>('2026-12-01');
  const [rainfallCustomToDate, setRainfallCustomToDate] = useState<string>('2026-12-12');
  const [rainfallHistorySeries, setRainfallHistorySeries] = useState<HistorySeries | null>(null);
  const [isRainfallHistoryLoading, setIsRainfallHistoryLoading] = useState<boolean>(false);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isHistoryLoading, setIsHistoryLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<BackendConnectionStatus>(() => {
    if (mode === 'demo') return 'demo';
    return isConfigured ? 'reconnecting' : 'not_configured';
  });
  const [reloadNonce, setReloadNonce] = useState(0);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const setDemoScenario = useCallback((scenario: DemoScenario) => {
    weatherService.setDemoScenario(scenario);
    setDemoScenarioState(scenario);
  }, []);

  const setCustomDateRange = useCallback((fromDate: string, toDate: string) => {
    setCustomFromDate(fromDate);
    setCustomToDate(toDate);
  }, []);

  const setRainfallCustomDateRange = useCallback((fromDate: string, toDate: string) => {
    setRainfallCustomFromDate(fromDate);
    setRainfallCustomToDate(toDate);
  }, []);

  const retry = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  // Primary snapshot + rainfall load
  useEffect(() => {
    if (mode === 'live' && !isConfigured) {
      setIsLoading(false);
      setError(null);
      setConnectionStatus('not_configured');
      return;
    }

    if (mode === 'demo' && demoScenario === 'loading') {
      setIsLoading(true);
      setError(null);
      setConnectionStatus('demo');
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    async function load() {
      try {
        if (mode === 'demo') {
          weatherService.setDemoScenario(demoScenario);
        }

        const dailyAllQuery = weatherService.buildHistoryQuery({
          preset: 'daily',
          stationId,
        });
        const weeklyAllQuery = weatherService.buildHistoryQuery({
          preset: 'weekly',
          stationId,
        });

        const [snap, rain, dailySeriesList, weeklySeriesList, prediction] = await Promise.all([
          weatherService.getSnapshot(stationId),
          weatherService.getRainfallAnalytics(stationId),
          weatherService.getHistory(dailyAllQuery),
          weatherService.getHistory(weeklyAllQuery),
          weatherService.getRainPrediction(stationId),
        ]);
        if (cancelled || !mountedRef.current) return;

        setSnapshot(snap);
        setRainfallAnalytics(rain);
        setOverviewHourlySeries(dailySeriesList);
        setOverviewDailySeries(weeklySeriesList);
        setTemp24hSeries(dailySeriesList.find((s) => s.type === 'temperature') ?? null);
        setRainPrediction(prediction);
        if (mode === 'demo') {
          setConnectionStatus(demoScenario === 'backend_unreachable' ? 'unreachable' : 'demo');
        } else {
          setConnectionStatus('connected');
        }
      } catch (err) {
        if (cancelled || !mountedRef.current) return;
        if (err instanceof BackendNotConfiguredError) {
          setConnectionStatus('not_configured');
          setError(null);
        } else {
          setConnectionStatus(mode === 'demo' ? 'demo' : 'unreachable');
          setError(err instanceof Error ? err.message : 'Unable to load telemetry data.');
        }
      } finally {
        if (!cancelled && mountedRef.current) {
          setIsLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [mode, isConfigured, stationId, demoScenario, reloadNonce]);

  // History + Wind Rose load
  useEffect(() => {
    if (mode === 'live' && !isConfigured) return;
    if (mode === 'demo' && (demoScenario === 'loading' || demoScenario === 'error')) return;

    let cancelled = false;
    setIsHistoryLoading(true);

    async function loadHistory() {
      try {
        const query = weatherService.buildHistoryQuery({
          preset: historyPreset,
          stationId,
          customFromDate,
          customToDate,
        });
        const [series, rose] = await Promise.all([
          weatherService.getHistory(query),
          weatherService.getWindRose(query),
        ]);
        if (cancelled || !mountedRef.current) return;
        setHistorySeries(series);
        setWindRose(rose);
      } catch {
        if (!cancelled && mountedRef.current) {
          setHistorySeries([]);
          setWindRose([]);
        }
      } finally {
        if (!cancelled && mountedRef.current) {
          setIsHistoryLoading(false);
        }
      }
    }

    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [
    mode,
    isConfigured,
    stationId,
    demoScenario,
    historyPreset,
    customFromDate,
    customToDate,
    reloadNonce,
  ]);

  // Dedicated Historical Humidity Trend load
  useEffect(() => {
    if (mode === 'live' && !isConfigured) return;
    if (mode === 'demo' && (demoScenario === 'loading' || demoScenario === 'error')) return;

    let cancelled = false;
    setIsHumidityHistoryLoading(true);

    async function loadHumidityHistory() {
      try {
        const query = weatherService.buildHumidityHistoryQuery({
          preset: humidityRangePreset,
          stationId,
        });
        const series = await weatherService.getHistory(query);
        if (cancelled || !mountedRef.current) return;
        setHumiditySeries(series[0] ?? null);
      } catch {
        if (!cancelled && mountedRef.current) {
          setHumiditySeries(null);
        }
      } finally {
        if (!cancelled && mountedRef.current) {
          setIsHumidityHistoryLoading(false);
        }
      }
    }

    loadHumidityHistory();
    return () => {
      cancelled = true;
    };
  }, [
    mode,
    isConfigured,
    stationId,
    demoScenario,
    humidityRangePreset,
    reloadNonce,
  ]);

  // Dedicated Historical Rainfall Series load
  useEffect(() => {
    if (mode === 'live' && !isConfigured) return;
    if (mode === 'demo' && (demoScenario === 'loading' || demoScenario === 'error')) return;

    let cancelled = false;
    setIsRainfallHistoryLoading(true);

    async function loadRainfallHistory() {
      try {
        const query = weatherService.buildRainfallHistoryQuery({
          preset: rainfallRangePreset,
          stationId,
          customFromDate: rainfallCustomFromDate,
          customToDate: rainfallCustomToDate,
        });
        const series = await weatherService.getHistory(query);
        if (cancelled || !mountedRef.current) return;
        setRainfallHistorySeries(series[0] ?? null);
      } catch {
        if (!cancelled && mountedRef.current) {
          setRainfallHistorySeries(null);
        }
      } finally {
        if (!cancelled && mountedRef.current) {
          setIsRainfallHistoryLoading(false);
        }
      }
    }

    loadRainfallHistory();
    return () => {
      cancelled = true;
    };
  }, [
    mode,
    isConfigured,
    stationId,
    demoScenario,
    rainfallRangePreset,
    rainfallCustomFromDate,
    rainfallCustomToDate,
    reloadNonce,
  ]);

  // Real-time stream / polling subscription (never fakes ticks in demo mode)
  useEffect(() => {
    if (mode === 'live' && !isConfigured) return;
    if (mode === 'demo' && (demoScenario === 'loading' || demoScenario === 'error')) return;

    const unsubscribe = weatherService.subscribeStream(stationId, {
      onReading: (reading: SensorReading) => {
        if (!mountedRef.current) return;
        setSnapshot((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            latestReadings: {
              ...prev.latestReadings,
              [reading.sensorId]: reading,
            },
            fetchedAt: new Date().toISOString(),
          };
        });
      },
      onConnectionChange: (state) => {
        if (!mountedRef.current) return;
        if (mode === 'demo') {
          setConnectionStatus(state === 'unreachable' ? 'unreachable' : 'demo');
        } else {
          setConnectionStatus(state);
        }
      },
    });

    return () => {
      unsubscribe();
    };
  }, [mode, isConfigured, stationId, demoScenario]);

  const referenceNowMs = weatherService.getReferenceNowMs();

  const healthSummaries = useMemo(() => {
    if (!snapshot) return [];
    const installedSensors = snapshot.sensors.filter((s) => s.installed);
    return buildSensorHealthSummaries(
      installedSensors,
      snapshot.devices,
      snapshot.latestReadings,
      snapshot.uptime24hBySensor,
      referenceNowMs,
      config,
    );
  }, [snapshot, referenceNowMs, config]);

  const rainDetection = useMemo(() => {
    const rateSensor =
      snapshot?.sensors.find(
        (s) => s.installed && s.type === 'rainfall' && s.rainfallKind === 'rate_mm_per_h',
      ) ?? null;
    const rateReading = rateSensor ? snapshot?.latestReadings[rateSensor.sensorId] : null;
    const rateDevice = rateSensor
      ? snapshot?.devices.find((d) => d.deviceId === rateSensor.deviceId)
      : undefined;

    return evaluateRainDetection({
      rateSensor,
      rateReading,
      rateDeviceStatus: rateDevice?.status,
      rainfallAnalytics,
      nowMs: referenceNowMs,
      config,
    });
  }, [snapshot, rainfallAnalytics, referenceNowMs, config]);

  const weatherVisual = useMemo(() => {
    const tempSummary = healthSummaries.find((s) => s.sensor.type === 'temperature') ?? null;
    const humSummary = healthSummaries.find((s) => s.sensor.type === 'humidity') ?? null;
    const uvSummary = healthSummaries.find((s) => s.sensor.type === 'uv_index') ?? null;
    return selectWeatherVisual({
      rainDetection,
      temperatureSummary: tempSummary,
      humiditySummary: humSummary,
      uvSummary,
      nowMs: referenceNowMs,
      timezone: config.timezone,
    });
  }, [rainDetection, healthSummaries, referenceNowMs, config.timezone]);

  const weatherEffect = useMemo(() => {
    const tempSummary = healthSummaries.find((s) => s.sensor.type === 'temperature') ?? null;
    const humSummary = healthSummaries.find((s) => s.sensor.type === 'humidity') ?? null;
    const uvSummary = healthSummaries.find((s) => s.sensor.type === 'uv_index') ?? null;
    return selectWeatherEffect({
      rainDetection,
      temperatureSummary: tempSummary,
      humiditySummary: humSummary,
      uvSummary,
      nowMs: referenceNowMs,
      timezone: config.timezone,
    });
  }, [rainDetection, healthSummaries, referenceNowMs, config.timezone]);

  return {
    mode,
    isConfigured,
    timezone: config.timezone,
    rainfallDashboardUrl: config.rainfallDashboardUrl,
    referenceNowMs,
    connectionStatus,
    snapshot,
    healthSummaries,
    rainDetection,
    weatherVisual,
    weatherEffect,
    rainPrediction,
    temp24hSeries,
    overviewHourlySeries,
    overviewDailySeries,
    humiditySeries,
    humidityRangePreset,
    setHumidityRangePreset,
    isHumidityHistoryLoading,
    historySeries,
    windRose,
    rainfallAnalytics,
    rainfallRangePreset,
    setRainfallRangePreset,
    rainfallCustomFromDate,
    rainfallCustomToDate,
    setRainfallCustomDateRange,
    rainfallHistorySeries,
    isRainfallHistoryLoading,
    isLoading,
    isHistoryLoading,
    error,
    stationId,
    setStationId,
    demoScenario,
    setDemoScenario,
    historyPreset,
    setHistoryPreset,
    customFromDate,
    customToDate,
    setCustomDateRange,
    retry,
  };
}
