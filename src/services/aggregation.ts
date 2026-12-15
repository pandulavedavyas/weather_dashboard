import type {
  HistoryBucket,
  HistoryBucketGranularity,
  HistoryQuery,
  HistorySeries,
  MetricType,
  RainfallAnalytics,
  RainfallMonthlyDay,
  Sensor,
  SensorReading,
  WindRoseBin,
} from '@/types/weather';
import { degreesToCompass16 } from '@/services/freshness';

interface ZonedDateParts {
  year: number;
  month: number; // 1-12
  day: number;   // 1-31
  hour: number;  // 0-23
  minute: number;
  second: number;
}

const dtfCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  let fmt = dtfCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    dtfCache.set(timeZone, fmt);
  }
  return fmt;
}

export function getZonedParts(utcMs: number, timeZone: string): ZonedDateParts {
  const parts = getFormatter(timeZone).formatToParts(new Date(utcMs));
  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = Number(p.value);
    }
  }
  // Intl may return hour 24 at midnight in some locales; normalize to 0
  const hour = map.hour === 24 ? 0 : map.hour;
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour,
    minute: map.minute,
    second: map.second,
  };
}

export function getLocalDateKey(utcMs: number, timeZone: string): string {
  const p = getZonedParts(utcMs, timeZone);
  const mm = String(p.month).padStart(2, '0');
  const dd = String(p.day).padStart(2, '0');
  return `${p.year}-${mm}-${dd}`;
}

export function zonedPartsToUtcMs(parts: ZonedDateParts, timeZone: string): number {
  const targetAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  let guess = targetAsUtc;
  for (let i = 0; i < 2; i++) {
    const actual = getZonedParts(guess, timeZone);
    const actualAsUtc = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
      actual.second,
    );
    const diff = targetAsUtc - actualAsUtc;
    if (diff === 0) break;
    guess += diff;
  }
  return guess;
}

export function getLocalMidnightUtcMs(utcMs: number, timeZone: string): number {
  const p = getZonedParts(utcMs, timeZone);
  return zonedPartsToUtcMs(
    { year: p.year, month: p.month, day: p.day, hour: 0, minute: 0, second: 0 },
    timeZone,
  );
}

/**
 * Circular mean for angles in degrees [0, 360).
 * Never uses arithmetic mean (e.g. mean of 350° and 10° = 0°, not 180°).
 * Returns null for empty input or exact vector cancellation.
 */
export function computeCircularMeanDegrees(anglesDeg: number[]): number | null {
  if (anglesDeg.length === 0) return null;
  let sumSin = 0;
  let sumCos = 0;
  for (const deg of anglesDeg) {
    const rad = (deg * Math.PI) / 180;
    sumSin += Math.sin(rad);
    sumCos += Math.cos(rad);
  }
  if (Math.hypot(sumSin, sumCos) < 1e-9) {
    return null;
  }
  let meanDeg = (Math.atan2(sumSin, sumCos) * 180) / Math.PI;
  if (meanDeg < 0) meanDeg += 360;
  return Math.round(meanDeg * 10) / 10;
}

/**
 * Computes 16-point wind rose bins from valid wind direction readings.
 */
export function computeWindRose(readings: SensorReading[]): WindRoseBin[] {
  const COMPASS_16 = [
    'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
    'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW',
  ];
  const counts = new Array<number>(16).fill(0);
  let total = 0;

  for (const r of readings) {
    if (r.type !== 'wind_direction' || r.quality !== 'valid' || r.value === null) continue;
    const compass = degreesToCompass16(r.value);
    if (!compass) continue;
    const idx = COMPASS_16.indexOf(compass);
    if (idx >= 0) {
      counts[idx] += 1;
      total += 1;
    }
  }

  return COMPASS_16.map((compass, idx) => ({
    compass,
    centerDeg: idx * 22.5,
    count: counts[idx],
    percentage: total > 0 ? Math.round((counts[idx] / total) * 1000) / 10 : 0,
  }));
}

export interface RainfallInterval {
  measuredAtMs: number;
  deltaMm: number;
  resetDetected: boolean;
}

/**
 * Converts a sorted series of valid rainfall readings into non-negative interval deltas.
 * Handles cumulative counter resets (e.g. ESP32 reboot where counter drops below previous)
 * without producing negative or inflated totals.
 */
export function computeRainfallIntervals(
  readings: SensorReading[],
  isCumulativeCounter: boolean,
  baselineCounterMm?: number,
): {
  intervals: RainfallInterval[];
  resetCount: number;
} {
  const valid = readings
    .filter((r) => r.type === 'rainfall' && r.quality === 'valid' && r.value !== null)
    .sort((a, b) => Date.parse(a.measuredAt) - Date.parse(b.measuredAt));

  if (valid.length === 0) {
    return { intervals: [], resetCount: 0 };
  }

  if (!isCumulativeCounter) {
    return {
      intervals: valid.map((r) => ({
        measuredAtMs: Date.parse(r.measuredAt),
        deltaMm: Math.max(0, r.value as number),
        resetDetected: false,
      })),
      resetCount: 0,
    };
  }

  const intervals: RainfallInterval[] = [];
  let resetCount = 0;
  let prev = baselineCounterMm;

  for (const r of valid) {
    const curr = r.value as number;
    const measuredAtMs = Date.parse(r.measuredAt);
    if (prev === undefined) {
      // First reading without prior baseline establishes the reference counter.
      prev = curr;
      intervals.push({
        measuredAtMs,
        deltaMm: 0,
        resetDetected: false,
      });
      continue;
    }

    if (curr >= prev) {
      intervals.push({
        measuredAtMs,
        deltaMm: curr - prev,
        resetDetected: false,
      });
    } else {
      // Counter reset detected (e.g. ESP32 rebooted): treat current value as post-reset delta
      resetCount += 1;
      intervals.push({
        measuredAtMs,
        deltaMm: curr,
        resetDetected: true,
      });
    }
    prev = curr;
  }

  return { intervals, resetCount };
}

function getBucketDurationMs(granularity: HistoryBucketGranularity): number {
  switch (granularity) {
    case '5m':
      return 5 * 60 * 1000;
    case '15m':
      return 15 * 60 * 1000;
    case '1h':
      return 60 * 60 * 1000;
    case '1d':
      return 24 * 60 * 60 * 1000;
    case '1w':
      return 7 * 24 * 60 * 60 * 1000;
  }
}

function formatBucketLabel(
  utcMs: number,
  granularity: HistoryBucketGranularity,
  timeZone: string,
): string {
  const date = new Date(utcMs);
  if (granularity === '5m' || granularity === '15m' || granularity === '1h') {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone,
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  }
  return new Intl.DateTimeFormat('en-IN', {
    timeZone,
    month: 'short',
    day: '2-digit',
  }).format(date);
}

interface BucketSlot {
  startMs: number;
  endMs: number;
}

function buildBucketSlots(
  fromMs: number,
  toMs: number,
  granularity: HistoryBucketGranularity,
  timeZone: string,
): BucketSlot[] {
  const slots: BucketSlot[] = [];
  if (toMs <= fromMs) return slots;

  if (granularity === '1d' || granularity === '1w') {
    const stepDays = granularity === '1w' ? 7 : 1;
    let cursorMs = getLocalMidnightUtcMs(fromMs, timeZone);
    while (cursorMs < toMs) {
      const p = getZonedParts(cursorMs, timeZone);
      const nextDate = new Date(Date.UTC(p.year, p.month - 1, p.day + stepDays));
      const nextMs = zonedPartsToUtcMs(
        {
          year: nextDate.getUTCFullYear(),
          month: nextDate.getUTCMonth() + 1,
          day: nextDate.getUTCDate(),
          hour: 0,
          minute: 0,
          second: 0,
        },
        timeZone,
      );
      slots.push({ startMs: cursorMs, endMs: Math.min(nextMs, toMs) });
      cursorMs = nextMs;
    }
    return slots;
  }

  const dur = getBucketDurationMs(granularity);
  let cursorMs = Math.floor(fromMs / dur) * dur;
  while (cursorMs < toMs) {
    const nextMs = cursorMs + dur;
    slots.push({ startMs: cursorMs, endMs: Math.min(nextMs, toMs) });
    cursorMs = nextMs;
  }
  return slots;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function getAggregationMethod(
  type: MetricType,
  rainfallKind?: 'rate_mm_per_h' | 'accumulation_mm',
): HistorySeries['aggregationMethod'] {
  if (type === 'wind_direction') return 'circular_mean';
  if (type === 'wind_speed') return 'avg_max_gust';
  if (type === 'rainfall' && rainfallKind !== 'rate_mm_per_h') return 'sum';
  return 'avg_min_max';
}

/**
 * Aggregates raw validated readings into timezone-aware historical buckets.
 * Empty buckets stay null so Recharts renders gaps (connectNulls={false}).
 * Suspect/invalid readings are excluded.
 */
export function aggregateReadingsToHistory(
  sensor: Sensor,
  readings: SensorReading[],
  query: HistoryQuery,
): HistorySeries {
  const fromMs = Date.parse(query.fromIso);
  const toMs = Date.parse(query.toIso);
  const slots = buildBucketSlots(fromMs, toMs, query.granularity, query.timezone);
  const method = getAggregationMethod(sensor.type, sensor.rainfallKind);

  const validReadings = readings
    .filter(
      (r) =>
        r.sensorId === sensor.sensorId &&
        r.quality === 'valid' &&
        r.value !== null &&
        Date.parse(r.measuredAt) >= fromMs &&
        Date.parse(r.measuredAt) < toMs,
    )
    .sort((a, b) => Date.parse(a.measuredAt) - Date.parse(b.measuredAt));

  // Precompute rainfall deltas if accumulation_mm
  const rainfallIntervals =
    sensor.type === 'rainfall' && sensor.rainfallKind !== 'rate_mm_per_h'
      ? computeRainfallIntervals(validReadings, Boolean(sensor.isCumulativeCounter)).intervals
      : null;

  const buckets: HistoryBucket[] = slots.map((slot) => {
    const spanSec = Math.max(1, (slot.endMs - slot.startMs) / 1000);
    const expectedSamples = Math.max(1, Math.floor(spanSec / sensor.expectedIntervalSec));

    if (rainfallIntervals) {
      const slotItems = rainfallIntervals.filter(
        (it) => it.measuredAtMs >= slot.startMs && it.measuredAtMs < slot.endMs,
      );
      const count = slotItems.length;
      const resetDetected = slotItems.some((it) => it.resetDetected);
      if (count === 0) {
        return {
          bucketStart: new Date(slot.startMs).toISOString(),
          bucketEnd: new Date(slot.endMs).toISOString(),
          label: formatBucketLabel(slot.startMs, query.granularity, query.timezone),
          sampleCount: 0,
          expectedSamples,
          incomplete: true,
          avg: null,
          min: null,
          max: null,
          sum: null,
          resetDetected: false,
        };
      }
      const total = round2(slotItems.reduce((acc, it) => acc + it.deltaMm, 0));
      const incomplete = count < Math.floor(expectedSamples * 0.8);
      return {
        bucketStart: new Date(slot.startMs).toISOString(),
        bucketEnd: new Date(slot.endMs).toISOString(),
        label: formatBucketLabel(slot.startMs, query.granularity, query.timezone),
        sampleCount: count,
        expectedSamples,
        incomplete,
        avg: null,
        min: null,
        max: null,
        sum: total,
        resetDetected,
      };
    }

    const slotReadings = validReadings.filter((r) => {
      const ms = Date.parse(r.measuredAt);
      return ms >= slot.startMs && ms < slot.endMs;
    });
    const values = slotReadings.map((r) => r.value as number);
    const count = values.length;

    if (count === 0) {
      return {
        bucketStart: new Date(slot.startMs).toISOString(),
        bucketEnd: new Date(slot.endMs).toISOString(),
        label: formatBucketLabel(slot.startMs, query.granularity, query.timezone),
        sampleCount: 0,
        expectedSamples,
        incomplete: true,
        avg: null,
        min: null,
        max: null,
        ...(method === 'avg_max_gust' ? { maxGust: null } : {}),
        ...(method === 'circular_mean' ? { circularMeanDeg: null } : {}),
      };
    }

    const incomplete = count < Math.floor(expectedSamples * 0.8);

    if (method === 'circular_mean') {
      const circular = computeCircularMeanDegrees(values);
      return {
        bucketStart: new Date(slot.startMs).toISOString(),
        bucketEnd: new Date(slot.endMs).toISOString(),
        label: formatBucketLabel(slot.startMs, query.granularity, query.timezone),
        sampleCount: count,
        expectedSamples,
        incomplete,
        avg: circular,
        min: null,
        max: null,
        circularMeanDeg: circular,
      };
    }

    const sum = values.reduce((a, b) => a + b, 0);
    const avg = round2(sum / count);
    const min = round2(Math.min(...values));
    const max = round2(Math.max(...values));

    return {
      bucketStart: new Date(slot.startMs).toISOString(),
      bucketEnd: new Date(slot.endMs).toISOString(),
      label: formatBucketLabel(slot.startMs, query.granularity, query.timezone),
      sampleCount: count,
      expectedSamples,
      incomplete,
      avg,
      min,
      max,
      ...(method === 'avg_max_gust' ? { maxGust: round1(max) } : {}),
    };
  });

  return {
    sensorId: sensor.sensorId,
    type: sensor.type,
    unit: sensor.unit,
    rainfallKind: sensor.rainfallKind,
    aggregationMethod: method,
    buckets,
  };
}

function sumIntervalsWithCompleteness(
  intervals: RainfallInterval[],
  startMs: number,
  endMs: number,
  expectedIntervalSec: number,
  nowMs: number,
): {
  totalMm: number | null;
  incomplete: boolean;
  resetCount: number;
} {
  const effectiveEnd = Math.min(endMs, nowMs);
  if (effectiveEnd <= startMs) {
    return { totalMm: null, incomplete: true, resetCount: 0 };
  }

  const slice = intervals.filter(
    (it) => it.measuredAtMs >= startMs && it.measuredAtMs < effectiveEnd,
  );
  if (slice.length === 0) {
    return { totalMm: null, incomplete: true, resetCount: 0 };
  }

  const expectedCount = Math.max(
    1,
    Math.floor((effectiveEnd - startMs) / (expectedIntervalSec * 1000)),
  );
  const maxAllowedGapMs = expectedIntervalSec * 2.5 * 1000;

  let hasGap = false;
  if (slice[0].measuredAtMs - startMs > maxAllowedGapMs) {
    hasGap = true;
  }
  for (let i = 1; i < slice.length; i++) {
    if (slice[i].measuredAtMs - slice[i - 1].measuredAtMs > maxAllowedGapMs) {
      hasGap = true;
      break;
    }
  }
  if (effectiveEnd - slice[slice.length - 1].measuredAtMs > maxAllowedGapMs) {
    hasGap = true;
  }

  const lowCoverage = slice.length < Math.floor(expectedCount * 0.85);
  const total = round2(slice.reduce((acc, it) => acc + it.deltaMm, 0));
  const resetCount = slice.filter((it) => it.resetDetected).length;

  return {
    totalMm: total,
    incomplete: hasGap || lowCoverage,
    resetCount,
  };
}

/**
 * Computes dedicated RainfallAnalytics separating live rate (mm/h) from
 * accumulated totals (mm) with timezone-aware daily/weekly/monthly boundaries,
 * counter-reset handling, and incomplete-data detection.
 */
export function computeRainfallAnalytics(
  params: {
    rateSensor?: Sensor;
    latestRateReading?: SensorReading | null;
    accumSensor?: Sensor;
    accumReadings: SensorReading[];
    nowMs: number;
    timeZone: string;
  },
): RainfallAnalytics {
  const { rateSensor, latestRateReading, accumSensor, accumReadings, nowMs, timeZone } = params;

  // 1. Live rate (mm/h)
  let liveRateMmPerH: number | null = null;
  let liveRateReason: string | undefined;
  if (!rateSensor || !rateSensor.installed) {
    liveRateReason = 'Rate sensor not installed';
  } else if (!latestRateReading || latestRateReading.value === null) {
    liveRateReason =
      latestRateReading?.deviceStatus === 'offline' ? 'Sensor offline' : 'No data';
  } else if (latestRateReading.quality === 'invalid') {
    liveRateReason = latestRateReading.validationIssue ?? 'Invalid reading';
  } else {
    liveRateMmPerH = round2(latestRateReading.value);
  }

  if (!accumSensor || !accumSensor.installed) {
    return {
      liveRateMmPerH,
      liveRateMeasuredAt: latestRateReading?.measuredAt ?? null,
      liveRateQuality: latestRateReading?.quality ?? null,
      liveRateReason,
      dailyAccumulatedMm: null,
      dailyIncomplete: true,
      dailyResetCount: 0,
      dailyMeasuredAt: null,
      thisWeekMm: null,
      thisWeekIncomplete: true,
      previousWeekMm: null,
      previousWeekIncomplete: true,
      monthlyTotalMm: null,
      monthlyIncomplete: true,
      monthlyRainyDays: 0,
      monthlyMaxDailyMm: null,
      monthlyMaxDailyDate: null,
      dailyTrend: [],
    };
  }

  const { intervals } = computeRainfallIntervals(
    accumReadings,
    Boolean(accumSensor.isCumulativeCounter),
  );

  const todayMidnightMs = getLocalMidnightUtcMs(nowMs, timeZone);
  const dayMs = 24 * 60 * 60 * 1000;

  // Today since local midnight
  const dailyStats = sumIntervalsWithCompleteness(
    intervals,
    todayMidnightMs,
    todayMidnightMs + dayMs,
    accumSensor.expectedIntervalSec,
    nowMs,
  );

  // Weekly comparison: last 7 local days (including today) vs previous 7 local days
  const todayParts = getZonedParts(nowMs, timeZone);
  const thisWeekStartDate = new Date(
    Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day - 6),
  );
  const thisWeekStartMs = zonedPartsToUtcMs(
    {
      year: thisWeekStartDate.getUTCFullYear(),
      month: thisWeekStartDate.getUTCMonth() + 1,
      day: thisWeekStartDate.getUTCDate(),
      hour: 0,
      minute: 0,
      second: 0,
    },
    timeZone,
  );

  const prevWeekStartDate = new Date(
    Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day - 13),
  );
  const prevWeekStartMs = zonedPartsToUtcMs(
    {
      year: prevWeekStartDate.getUTCFullYear(),
      month: prevWeekStartDate.getUTCMonth() + 1,
      day: prevWeekStartDate.getUTCDate(),
      hour: 0,
      minute: 0,
      second: 0,
    },
    timeZone,
  );

  const thisWeekStats = sumIntervalsWithCompleteness(
    intervals,
    thisWeekStartMs,
    todayMidnightMs + dayMs,
    accumSensor.expectedIntervalSec,
    nowMs,
  );
  const prevWeekStats = sumIntervalsWithCompleteness(
    intervals,
    prevWeekStartMs,
    thisWeekStartMs,
    accumSensor.expectedIntervalSec,
    nowMs,
  );

  // Monthly statistics (30 local days ending today, or current calendar month)
  const monthStartMs = zonedPartsToUtcMs(
    { year: todayParts.year, month: todayParts.month, day: 1, hour: 0, minute: 0, second: 0 },
    timeZone,
  );

  const dailyTrend: RainfallMonthlyDay[] = [];
  let monthlyTotal = 0;
  let monthlyHasAny = false;
  let monthlyIncomplete = false;
  let monthlyRainyDays = 0;
  let monthlyMaxDailyMm: number | null = null;
  let monthlyMaxDailyDate: string | null = null;

  for (let d = 1; d <= todayParts.day; d++) {
    const dStart = zonedPartsToUtcMs(
      { year: todayParts.year, month: todayParts.month, day: d, hour: 0, minute: 0, second: 0 },
      timeZone,
    );
    const nextDate = new Date(Date.UTC(todayParts.year, todayParts.month - 1, d + 1));
    const dEnd = zonedPartsToUtcMs(
      {
        year: nextDate.getUTCFullYear(),
        month: nextDate.getUTCMonth() + 1,
        day: nextDate.getUTCDate(),
        hour: 0,
        minute: 0,
        second: 0,
      },
      timeZone,
    );
    const stats = sumIntervalsWithCompleteness(
      intervals,
      dStart,
      dEnd,
      accumSensor.expectedIntervalSec,
      nowMs,
    );
    const dateKey = getLocalDateKey(dStart, timeZone);
    const label = new Intl.DateTimeFormat('en-IN', {
      timeZone,
      month: 'short',
      day: 'numeric',
    }).format(new Date(dStart));

    dailyTrend.push({
      dateKey,
      label,
      totalMm: stats.totalMm,
      incomplete: stats.incomplete,
      resetDetected: stats.resetCount > 0,
    });

    if (stats.incomplete) monthlyIncomplete = true;
    if (stats.totalMm !== null) {
      monthlyHasAny = true;
      monthlyTotal += stats.totalMm;
      if (stats.totalMm >= 0.2) monthlyRainyDays += 1;
      if (monthlyMaxDailyMm === null || stats.totalMm > monthlyMaxDailyMm) {
        monthlyMaxDailyMm = stats.totalMm;
        monthlyMaxDailyDate = dateKey;
      }
    }
  }

  // If month start was before our available data window, ensure monthlyIncomplete reflects it
  const validAccumSorted = accumReadings.filter(
    (r) => r.quality === 'valid' && r.value !== null,
  );
  const latestAccumAt =
    validAccumSorted.length > 0
      ? validAccumSorted[validAccumSorted.length - 1].measuredAt
      : null;

  if (
    validAccumSorted.length === 0 ||
    Date.parse(validAccumSorted[0].measuredAt) - monthStartMs >
      accumSensor.expectedIntervalSec * 2.5 * 1000
  ) {
    monthlyIncomplete = true;
  }

  return {
    liveRateMmPerH,
    liveRateMeasuredAt: latestRateReading?.measuredAt ?? null,
    liveRateQuality: latestRateReading?.quality ?? null,
    liveRateReason,
    dailyAccumulatedMm: dailyStats.totalMm,
    dailyIncomplete: dailyStats.incomplete,
    dailyResetCount: dailyStats.resetCount,
    dailyMeasuredAt: latestAccumAt,
    thisWeekMm: thisWeekStats.totalMm,
    thisWeekIncomplete: thisWeekStats.incomplete,
    previousWeekMm: prevWeekStats.totalMm,
    previousWeekIncomplete: prevWeekStats.incomplete,
    monthlyTotalMm: monthlyHasAny ? round2(monthlyTotal) : null,
    monthlyIncomplete,
    monthlyRainyDays,
    monthlyMaxDailyMm,
    monthlyMaxDailyDate,
    dailyTrend,
  };
}
