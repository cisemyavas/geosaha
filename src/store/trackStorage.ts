import Storage from 'expo-sqlite/kv-store';

import { roundCoordinate } from '@/lib/geo/coordinates';
import type { TrackPoint } from '@/types/domain';

import { trackStorageKey } from './keys';

/** One reading: latitude, longitude, accuracy, ms after the first, segment. */
type StoredReading = [number, number, number | null, number, number];

/**
 * A walked track as stored. Readings are arrays rather than objects, which
 * cuts a long walk to about a third of the size, and times are offsets from
 * the first reading.
 */
export type StoredTrack = {
  version: 1;
  /** ISO 8601, UTC. */
  firstRecordedAt: string;
  readings: StoredReading[];
};

const EPOCH_ISO = new Date(0).toISOString();

function roundAccuracy(accuracyM: number | null): number | null {
  return accuracyM === null ? null : Math.round(accuracyM * 10) / 10;
}

/** Coordinates keep the export's 7 decimals (about 1 cm). */
export function encodeTrack(track: readonly TrackPoint[]): StoredTrack {
  const firstRecordedAt = track[0]?.recordedAt ?? EPOCH_ISO;
  const start = Date.parse(firstRecordedAt);

  return {
    version: 1,
    firstRecordedAt,
    readings: track.map((point) => [
      roundCoordinate(point.latitude),
      roundCoordinate(point.longitude),
      roundAccuracy(point.accuracyM),
      Date.parse(point.recordedAt) - start,
      point.segment,
    ]),
  };
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function readingToPoint(reading: unknown, start: number): TrackPoint | null {
  if (!Array.isArray(reading)) return null;
  const [latitude, longitude, accuracyM, offsetMs, segment] = reading as unknown[];
  if (
    !isFiniteNumber(latitude) ||
    !isFiniteNumber(longitude) ||
    !isFiniteNumber(offsetMs) ||
    !isFiniteNumber(segment)
  ) {
    return null;
  }
  return {
    latitude,
    longitude,
    accuracyM: isFiniteNumber(accuracyM) ? accuracyM : null,
    recordedAt: new Date(start + offsetMs).toISOString(),
    segment,
  };
}

/** Reads a stored track back. Anything unreadable gives an empty track. */
export function decodeTrack(stored: unknown): TrackPoint[] {
  if (typeof stored !== 'object' || stored === null) return [];
  if (!('version' in stored) || stored.version !== 1) return [];
  if (!('readings' in stored) || !Array.isArray(stored.readings)) return [];

  const start =
    'firstRecordedAt' in stored && typeof stored.firstRecordedAt === 'string'
      ? Date.parse(stored.firstRecordedAt)
      : Number.NaN;
  if (Number.isNaN(start)) return [];

  const points: TrackPoint[] = [];
  for (const reading of stored.readings) {
    const point = readingToPoint(reading, start);
    if (point) points.push(point);
  }
  return points;
}

/** Rejects if the write fails, so a save can keep the draft and say so. */
export async function saveTrack(
  areaId: string,
  track: readonly TrackPoint[],
): Promise<void> {
  await Storage.setItem(trackStorageKey(areaId), JSON.stringify(encodeTrack(track)));
}

/** The saved track of an area; empty when it has none or it cannot be read. */
export async function loadTrack(areaId: string): Promise<TrackPoint[]> {
  try {
    const raw = await Storage.getItem(trackStorageKey(areaId));
    return raw === null ? [] : decodeTrack(JSON.parse(raw));
  } catch {
    return [];
  }
}

/**
 * Deletes the tracks of removed areas. Failures are ignored: a leftover track
 * belongs to no area and is never read.
 */
export async function removeTracks(areaIds: readonly string[]): Promise<void> {
  await Promise.all(
    areaIds.map((areaId) =>
      Storage.removeItem(trackStorageKey(areaId)).catch(() => undefined),
    ),
  );
}
