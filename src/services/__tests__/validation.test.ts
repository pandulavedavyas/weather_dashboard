import { describe, expect, it } from 'vitest';
import { getWeatherConfig } from '@/config/weather-config';
import { mapReadingsPayload } from '@/services/mapper';
import {
  validateAndDedupeReadings,
  validateSensorReading,
} from '@/services/validation';

const config = getWeatherConfig();
const NOW_MS = Date.parse('2026-12-12T10:15:00.000Z');

describe('validation & mapper', () => {
  it('rejects malformed payloads and logs diagnostics', () => {
    const res = validateSensorReading(
      { sensorId: '', type: 'temperature', value: 'bad' },
      config,
      NOW_MS,
      false,
    );
    expect(res.accepted).toBe(false);
    expect(res.diagnostics[0]?.code).toBe('schema_invalid');
  });

  it('flags out-of-range values as invalid without clamping or coercing to 0', () => {
    const tooHot = validateSensorReading(
      {
        sensorId: 'temp-01',
        type: 'temperature',
        value: 84.5,
        unit: '°C',
        measuredAt: '2026-12-12T10:14:00.000Z',
        receivedAt: '2026-12-12T10:14:02.000Z',
        quality: 'valid',
        deviceStatus: 'online',
      },
      config,
      NOW_MS,
      false,
    );

    expect(tooHot.accepted).toBe(true);
    expect(tooHot.reading?.quality).toBe('invalid');
    expect(tooHot.reading?.value).toBe(84.5);

    const negativeRain = validateSensorReading(
      {
        sensorId: 'rain-01',
        type: 'rainfall',
        value: -3.2,
        unit: 'mm',
        measuredAt: '2026-12-12T10:14:00.000Z',
        receivedAt: '2026-12-12T10:14:02.000Z',
        quality: 'valid',
        deviceStatus: 'online',
        rainfallKind: 'accumulation_mm',
      },
      config,
      NOW_MS,
      false,
    );

    expect(negativeRain.accepted).toBe(true);
    expect(negativeRain.reading?.quality).toBe('invalid');
    expect(negativeRain.reading?.value).toBe(-3.2);
  });

  it('preserves null values without converting to 0', () => {
    const res = validateSensorReading(
      {
        sensorId: 'uv-01',
        type: 'uv_index',
        value: null,
        unit: 'UV',
        measuredAt: '2026-12-12T10:14:00.000Z',
        receivedAt: '2026-12-12T10:14:02.000Z',
        quality: 'valid',
        deviceStatus: 'online',
      },
      config,
      NOW_MS,
      false,
    );
    expect(res.accepted).toBe(true);
    expect(res.reading?.value).toBeNull();
  });

  it('flags unexpected units as suspect without silently converting', () => {
    const res = validateSensorReading(
      {
        sensorId: 'temp-01',
        type: 'temperature',
        value: 25.0,
        unit: '°F',
        measuredAt: '2026-12-12T10:14:00.000Z',
        receivedAt: '2026-12-12T10:14:02.000Z',
        quality: 'valid',
        deviceStatus: 'online',
      },
      config,
      NOW_MS,
      false,
    );
    expect(res.accepted).toBe(true);
    expect(res.reading?.quality).toBe('suspect');
    expect(res.reading?.value).toBe(25.0);
    expect(res.reading?.unit).toBe('°F');
    expect(res.diagnostics.some((d) => d.code === 'unexpected_unit')).toBe(true);
  });

  it('rejects implausible 1970 and future timestamps', () => {
    const epoch1970 = validateSensorReading(
      {
        sensorId: 'temp-01',
        type: 'temperature',
        value: 25,
        unit: '°C',
        measuredAt: '1970-01-01T00:00:10.000Z',
        receivedAt: '2026-12-12T10:14:02.000Z',
        quality: 'valid',
        deviceStatus: 'online',
      },
      config,
      NOW_MS,
      false,
    );
    expect(epoch1970.accepted).toBe(false);
    expect(epoch1970.diagnostics[0]?.code).toBe('timestamp_invalid');

    const future = validateSensorReading(
      {
        sensorId: 'temp-01',
        type: 'temperature',
        value: 25,
        unit: '°C',
        measuredAt: '2026-12-12T12:00:00.000Z',
        receivedAt: '2026-12-12T10:14:02.000Z',
        quality: 'valid',
        deviceStatus: 'online',
      },
      config,
      NOW_MS,
      false,
    );
    expect(future.accepted).toBe(false);
    expect(future.diagnostics[0]?.code).toBe('timestamp_invalid');
  });

  it('deduplicates by (sensorId, measuredAt) and sorts out-of-order readings', () => {
    const { readings, diagnostics } = validateAndDedupeReadings(
      [
        {
          sensorId: 'temp-01',
          type: 'temperature',
          value: 28.0,
          unit: '°C',
          measuredAt: '2026-12-12T10:10:00.000Z',
          receivedAt: '2026-12-12T10:10:05.000Z',
          quality: 'valid',
          deviceStatus: 'online',
        },
        {
          sensorId: 'temp-01',
          type: 'temperature',
          value: 26.5,
          unit: '°C',
          measuredAt: '2026-12-12T10:05:00.000Z',
          receivedAt: '2026-12-12T10:05:02.000Z',
          quality: 'valid',
          deviceStatus: 'online',
        },
        {
          sensorId: 'temp-01',
          type: 'temperature',
          value: 28.1,
          unit: '°C',
          measuredAt: '2026-12-12T10:10:00+00:00',
          receivedAt: '2026-12-12T10:10:12.000Z',
          quality: 'valid',
          deviceStatus: 'online',
        },
      ],
      config,
      NOW_MS,
      false,
    );

    expect(readings).toHaveLength(2);
    expect(readings[0].value).toBe(26.5);
    expect(readings[1].value).toBe(28.1);
    expect(diagnostics.some((d) => d.code === 'duplicate_dropped')).toBe(true);
  });

  it('maps snake_case backend payloads cleanly in mapper', () => {
    const mapped = mapReadingsPayload(
      {
        readings: [
          {
            sensor_id: 'hum-01',
            device_id: 'esp32-roof-01',
            metric_type: 'humidity',
            value: 61.2,
            unit: '%',
            measured_at: '2026-12-12T10:14:00.000Z',
            received_at: '2026-12-12T10:14:03.000Z',
            quality: 'valid',
            device_status: 'online',
          },
        ],
      },
      config,
      NOW_MS,
    );

    expect(mapped.readings).toHaveLength(1);
    expect(mapped.readings[0].sensorId).toBe('hum-01');
    expect(mapped.readings[0].value).toBe(61.2);
  });
});
