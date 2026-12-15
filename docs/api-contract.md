# College IoT Weather Monitoring — API Contract

> **STATUS: PROPOSED, NOT IMPLEMENTED.**  
> This document defines the proposed contract between ESP32 weather nodes, the ingestion/query backend, and the read-only Next.js dashboard. No backend endpoints or ESP32 firmware are implemented in this repository yet. All dashboard endpoint paths remain configurable via `NEXT_PUBLIC_PATH_*` environment variables.

---

## 1. Architecture & Security Boundaries

```
Physical Sensors → ESP32 Node ──(Device Ingestion Key / mTLS)──▶ Backend API → Time-Series DB
                                                                      │
                                                (Read-only HTTP + SSE)│
                                                                      ▼
                                                               Next.js Dashboard
```

- **Read-only frontend**: The Next.js browser client MUST NEVER hold device ingestion keys, write credentials, or secrets in `NEXT_PUBLIC_*` variables.
- **Timestamps**: All timestamps stored and transmitted across APIs MUST be **ISO-8601 UTC** (e.g., `2026-12-12T10:15:00.000Z`). Daily/weekly/monthly bucketing uses the configurable `timezone` parameter (default `Asia/Kolkata`).
- **Missing values**: Missing or failed sensor reads MUST be transmitted as `null`, never coerced to `0`.
- **Rainfall semantics**: Backend payloads MUST make `rainfallKind` explicit (`"rate_mm_per_h"` or `"accumulation_mm"`), and specify `isCumulativeCounter: true | false` for tipping-bucket counters so ESP32 reboot resets can be handled cleanly. Once confirmed with hardware/backend, document the authoritative choice below.
  - _Pending confirmation_: Does the tipping-bucket node transmit `accumulation_mm` as a cumulative boot counter, per-interval delta, or both `rate_mm_per_h` + `accumulation_mm`?

---

## 2. Example ESP32 → Backend Ingestion Payload (PROPOSED)

`POST /api/v1/ingest` _(Server-to-device endpoint; NOT called by the Next.js browser dashboard)_

Headers:
```http
Content-Type: application/json
X-Device-Id: esp32-roof-01
Authorization: Bearer <device-specific-ingestion-token>
```

Body:
```json
{
  "deviceId": "esp32-roof-01",
  "stationId": "main-block",
  "firmware": "v2.4.1-bme",
  "rssiDbm": -62,
  "batteryPct": 94,
  "measuredAt": "2026-12-12T10:15:00.000Z",
  "readings": [
    {
      "sensorId": "temp-01",
      "type": "temperature",
      "value": 28.4,
      "unit": "°C"
    },
    {
      "sensorId": "hum-01",
      "type": "humidity",
      "value": 58.2,
      "unit": "%"
    },
    {
      "sensorId": "press-01",
      "type": "pressure",
      "value": 1012.8,
      "unit": "hPa"
    },
    {
      "sensorId": "rain-rate-01",
      "type": "rainfall",
      "rainfallKind": "rate_mm_per_h",
      "value": 2.4,
      "unit": "mm/h"
    },
    {
      "sensorId": "rain-accum-01",
      "type": "rainfall",
      "rainfallKind": "accumulation_mm",
      "isCumulativeCounter": true,
      "value": 14.6,
      "unit": "mm"
    },
    {
      "sensorId": "uv-01",
      "type": "uv_index",
      "value": null,
      "unit": "UV"
    }
  ]
}
```

Backend ingestion responsibilities:
1. Authenticate device token and verify `deviceId` ownership.
2. Stamp `receivedAt` in UTC on arrival.
3. Deduplicate on `(sensorId, measuredAt)` for offline-buffered ESP32 retries.
4. Preserve `null` values without substituting `0`.

---

## 3. Proposed Read-Only Dashboard Endpoints

All paths below are defaults for `NEXT_PUBLIC_PATH_*` and can be overridden without touching UI code.

### 3.1 List Devices (`NEXT_PUBLIC_PATH_DEVICES`)
`GET /api/v1/devices?stationId={optional}`

```json
{
  "devices": [
    {
      "deviceId": "esp32-roof-01",
      "name": "ESP32-S3 Rooftop Node A",
      "stationId": "main-block",
      "status": "online",
      "lastSeenAt": "2026-12-12T10:14:25.000Z",
      "firmware": "v2.4.1-bme",
      "rssiDbm": -62,
      "batteryPct": 94,
      "expectedIntervalSec": 60
    }
  ]
}
```

### 3.2 Sensor Registry (`NEXT_PUBLIC_PATH_SENSORS`)
`GET /api/v1/sensors?stationId={optional}`

```json
{
  "stations": [
    {
      "stationId": "main-block",
      "name": "Main Academic Block",
      "location": "Rooftop Mast · 18m AGL"
    }
  ],
  "sensors": [
    {
      "sensorId": "temp-01",
      "deviceId": "esp32-roof-01",
      "stationId": "main-block",
      "name": "Ambient Temperature",
      "type": "temperature",
      "unit": "°C",
      "installed": true,
      "expectedIntervalSec": 60
    },
    {
      "sensorId": "rain-accum-01",
      "deviceId": "esp32-roof-01",
      "stationId": "main-block",
      "name": "Tipping Bucket Counter",
      "type": "rainfall",
      "unit": "mm",
      "installed": true,
      "expectedIntervalSec": 300,
      "rainfallKind": "accumulation_mm",
      "isCumulativeCounter": true
    }
  ]
}
```

### 3.3 Latest Readings & 24h Uptime (`NEXT_PUBLIC_PATH_LATEST`)
`GET /api/v1/readings/latest?stationId={optional}`

```json
{
  "readings": [
    {
      "sensorId": "temp-01",
      "deviceId": "esp32-roof-01",
      "stationId": "main-block",
      "type": "temperature",
      "value": 28.4,
      "unit": "°C",
      "measuredAt": "2026-12-12T10:14:25.000Z",
      "receivedAt": "2026-12-12T10:14:27.000Z",
      "quality": "valid",
      "deviceStatus": "online"
    }
  ],
  "uptime24hBySensor": {
    "temp-01": { "received": 1428, "expected": 1440 }
  }
}
```

### 3.4 Historical Aggregated Series (`NEXT_PUBLIC_PATH_HISTORY`)
`GET /api/v1/readings/history?stationId={opt}&sensorId={opt}&metric={opt}&from={ISO}&to={ISO}&granularity=5m|15m|1h|1d|1w&timezone=Asia/Kolkata`

- Server-side bucketing SHOULD be performed in the requested `timezone` so long ranges (up to 90 days) never pull raw high-frequency rows to the browser.
- Empty buckets MUST have `sampleCount: 0` and `null` values (never `0` or interpolated values).
- Aggregation rules by metric:
  - `temperature`, `humidity`, `pressure`, `uv_index`: `avg`, `min`, `max`
  - `wind_speed`: `avg`, `maxGust`
  - `wind_direction`: `circularMeanDeg` (`atan2(sum(sin), sum(cos))`, never arithmetic mean)
  - `rainfall` (`accumulation_mm`): `sum` (with ESP32 counter-reset handling)

```json
{
  "series": [
    {
      "sensorId": "temp-01",
      "type": "temperature",
      "unit": "°C",
      "aggregationMethod": "avg_min_max",
      "buckets": [
        {
          "bucketStart": "2026-12-12T09:00:00.000Z",
          "bucketEnd": "2026-12-12T10:00:00.000Z",
          "sampleCount": 58,
          "expectedSamples": 60,
          "incomplete": false,
          "avg": 28.1,
          "min": 27.6,
          "max": 28.5
        },
        {
          "bucketStart": "2026-12-12T10:00:00.000Z",
          "bucketEnd": "2026-12-12T11:00:00.000Z",
          "sampleCount": 0,
          "expectedSamples": 60,
          "incomplete": true,
          "avg": null,
          "min": null,
          "max": null
        }
      ]
    }
  ]
}
```

### 3.5 Real-Time Stream (`NEXT_PUBLIC_PATH_STREAM`)
`GET /api/v1/readings/stream?stationId={optional}` (`text/event-stream` SSE)

Each SSE `data:` frame emits a single validated `SensorReading` JSON object:
```
event: message
data: {"sensorId":"temp-01","type":"temperature","value":28.5,"unit":"°C","measuredAt":"2026-12-12T10:15:25.000Z","receivedAt":"2026-12-12T10:15:27.000Z","quality":"valid","deviceStatus":"online"}
```
