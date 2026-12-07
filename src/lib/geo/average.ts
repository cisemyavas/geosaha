import { distanceM, median, type LatLng } from './coordinates';

export type GpsSample = {
  latitude: number;
  longitude: number;
  /** Reported horizontal accuracy in metres; null when the OS omits it. */
  accuracyM: number | null;
  altitudeM?: number | null;
  /** Epoch milliseconds. */
  timestamp: number;
};

export type AverageOptions = {
  /** Samples worse than this are dropped, unless that would drop them all. */
  accuracyThresholdM: number;
  /** Samples older than this, relative to the newest, are dropped. */
  maxAgeMs?: number;
  /** Drop samples farther from the provisional centre than this × the median. */
  outlierFactor?: number;
};

export type AveragedPoint = {
  latitude: number;
  longitude: number;
  altitudeM: number | null;
  /** Median accuracy of the samples kept — never flattered by averaging. */
  accuracyM: number;
  /** Farthest kept sample from the result, in metres. */
  spreadM: number;
  sampleCount: number;
};

const DEFAULT_MAX_AGE_MS = 10_000;
const DEFAULT_OUTLIER_FACTOR = 2.5;
/** Stands in for a missing accuracy so such samples weigh the least. */
const ASSUMED_WORST_ACCURACY_M = 50;

function effectiveAccuracy(sample: GpsSample): number {
  if (sample.accuracyM === null || !Number.isFinite(sample.accuracyM)) {
    return ASSUMED_WORST_ACCURACY_M;
  }
  return Math.max(0.5, sample.accuracyM);
}

/**
 * Averages a burst of GPS readings into one point.
 *
 * Stale and low-accuracy readings go first, then readings that sit far from the
 * cluster, then the rest are averaged weighted by 1/accuracy² — the usual
 * inverse-variance weighting, so a ±2 m reading counts about 25× a ±10 m one.
 *
 * The reported accuracy is the median of the kept samples rather than the
 * averaged value's formal error: the app must not claim to be more accurate
 * than the receiver was.
 *
 * Returns null only when given no samples.
 */
export function averageSamples(
  samples: readonly GpsSample[],
  options: AverageOptions,
): AveragedPoint | null {
  if (samples.length === 0) return null;

  const maxAgeMs = options.maxAgeMs ?? DEFAULT_MAX_AGE_MS;
  const outlierFactor = options.outlierFactor ?? DEFAULT_OUTLIER_FACTOR;

  const newest = Math.max(...samples.map((sample) => sample.timestamp));
  const fresh = samples.filter(
    (sample) => newest - sample.timestamp <= maxAgeMs,
  );
  const pool = fresh.length > 0 ? fresh : [...samples];

  // Falling back to the whole pool keeps a point capturable in poor
  // conditions; the low accuracy then surfaces as a warning downstream.
  const accurate = pool.filter(
    (sample) => effectiveAccuracy(sample) <= options.accuracyThresholdM,
  );
  const candidates = accurate.length > 0 ? accurate : pool;

  const kept =
    candidates.length >= 3
      ? rejectOutliers(candidates, outlierFactor)
      : candidates;

  const result = weightedMean(kept);
  const accuracies = kept.map(effectiveAccuracy);
  const altitudes = kept
    .map((sample) => sample.altitudeM)
    .filter((value): value is number => typeof value === 'number');

  return {
    latitude: result.latitude,
    longitude: result.longitude,
    altitudeM: altitudes.length > 0 ? median(altitudes) : null,
    accuracyM: median(accuracies),
    spreadM: kept.reduce(
      (worst, sample) => Math.max(worst, distanceM(sample, result)),
      0,
    ),
    sampleCount: kept.length,
  };
}

function weightedMean(samples: readonly GpsSample[]): LatLng {
  let latSum = 0;
  let lngSum = 0;
  let weightSum = 0;

  for (const sample of samples) {
    const weight = 1 / effectiveAccuracy(sample) ** 2;
    latSum += sample.latitude * weight;
    lngSum += sample.longitude * weight;
    weightSum += weight;
  }

  if (weightSum === 0) {
    return { latitude: 0, longitude: 0 };
  }

  return { latitude: latSum / weightSum, longitude: lngSum / weightSum };
}

/**
 * Drops readings that sit far outside the cluster — a single GPS jump would
 * otherwise drag the average several metres.
 */
function rejectOutliers(
  samples: readonly GpsSample[],
  factor: number,
): GpsSample[] {
  const provisional = weightedMean(samples);
  const distances = samples.map((sample) => distanceM(sample, provisional));
  const medianDistance = median(distances);

  // A tight cluster has a near-zero median, which would reject everything.
  if (medianDistance < 0.5) return [...samples];

  const limit = medianDistance * factor;
  const kept = samples.filter((_, index) => (distances[index] ?? 0) <= limit);
  return kept.length > 0 ? kept : [...samples];
}
