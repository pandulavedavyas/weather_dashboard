import type {
  DemoScenario,
  HistoryQuery,
  HistorySeries,
  RainPredictionState,
  RainfallAnalytics,
  SensorReading,
  WeatherSnapshot,
  WindRoseBin,
} from '@/types/weather';

export interface StreamHandlers {
  onReading: (reading: SensorReading) => void;
  onConnectionChange: (state: 'connected' | 'reconnecting' | 'unreachable') => void;
  onError?: (err: Error) => void;
}

export interface WeatherDataSource {
  readonly mode: 'demo' | 'live';
  isConfigured(): boolean;
  getReferenceNowMs(): number;
  getSnapshot(stationId?: string): Promise<WeatherSnapshot>;
  getHistory(query: HistoryQuery): Promise<HistorySeries[]>;
  getRainfallAnalytics(stationId?: string): Promise<RainfallAnalytics>;
  getWindRose(query: HistoryQuery): Promise<WindRoseBin[]>;
  getRainPrediction(stationId?: string): Promise<RainPredictionState>;
  subscribeStream(
    stationId: string | undefined,
    handlers: StreamHandlers,
  ): () => void;
  setDemoScenario?(scenario: DemoScenario): void;
  getDemoScenario?(): DemoScenario;
}
