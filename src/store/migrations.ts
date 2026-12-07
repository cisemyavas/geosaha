import Storage from 'expo-sqlite/kv-store';

import type {
  Area,
  AreaPart,
  Draft,
  DraftPhase,
  MeasureMode,
  Point,
  TrackPoint,
} from '@/types/domain';

import { partId } from './parts';

/*
 * Version 1 stored one polygon per record, its totals (area, perimeter, walked
 * length, average accuracy) and the place fields of the old form (province,
 * district, neighbourhood, description, surveyor). Version 2 keeps the name,
 * puts the points in a single part, and computes totals when they are needed.
 *
 * Every function here must return for any input. If a zustand `migrate`
 * throws, the store never reports itself hydrated and the app stays on the
 * splash screen.
 */

type StoredObject = Record<string, unknown>;

function isObject(value: unknown): value is StoredObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The name was the one required field of the old form. */
function nameFromV1(record: StoredObject): string {
  const { info } = record;
  return isObject(info) && typeof info.name === 'string' ? info.name : '';
}

function modeOf(value: unknown): MeasureMode {
  return value === 'free' ? 'free' : 'quad';
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Version 1 points have the version 2 shape; only the container changes. */
function pointsOf(value: unknown): Point[] {
  return Array.isArray(value) ? value.filter(isObject).map((p) => p as Point) : [];
}

function trackOf(value: unknown): TrackPoint[] {
  return Array.isArray(value)
    ? value.filter(isObject).map((p) => p as TrackPoint)
    : [];
}

const DRAFT_PHASES: readonly DraftPhase[] = ['ready', 'measuring', 'paused', 'review'];

function phaseOf(value: unknown): DraftPhase {
  return DRAFT_PHASES.find((phase) => phase === value) ?? 'ready';
}

function singlePart(areaId: string, points: Point[]): AreaPart[] {
  return points.length > 0 ? [{ id: partId(areaId, 1), points }] : [];
}

function areaFromV1(record: unknown): Area | null {
  if (!isObject(record) || typeof record.id !== 'string') return null;

  const createdAt = stringOr(record.createdAt, new Date(0).toISOString());
  const finishedAt = stringOr(record.finishedAt, createdAt);

  return {
    id: record.id,
    name: nameFromV1(record),
    mode: modeOf(record.mode),
    parts: singlePart(record.id, pointsOf(record.points)),
    // Version 1 dropped the walked track on save, so there is none to point to.
    trackPointCount: 0,
    activeDurationSec: numberOr(record.activeDurationSec, 0),
    startedAt: stringOr(record.startedAt, finishedAt),
    finishedAt,
    createdAt,
    updatedAt: stringOr(record.updatedAt, createdAt),
  };
}

/** Upgrades the stored `{ areas }` state. Unreadable entries are left out. */
export function migrateAreasFromV1(persisted: unknown): { areas: Area[] } {
  const stored = isObject(persisted) ? persisted.areas : undefined;
  if (!Array.isArray(stored)) return { areas: [] };

  const areas: Area[] = [];
  for (const record of stored) {
    const area = areaFromV1(record);
    if (area) areas.push(area);
  }
  return { areas };
}

/** Upgrades the stored `{ draft }` state, keeping an unfinished measurement. */
export function migrateDraftFromV1(persisted: unknown): { draft: Draft | null } {
  const record = isObject(persisted) ? persisted.draft : undefined;
  if (!isObject(record) || typeof record.id !== 'string') return { draft: null };

  const createdAt = stringOr(record.createdAt, new Date().toISOString());

  return {
    draft: {
      id: record.id,
      name: nameFromV1(record),
      mode: modeOf(record.mode),
      phase: phaseOf(record.phase),
      parts: [],
      points: pointsOf(record.points),
      track: trackOf(record.track),
      segment: numberOr(record.segment, 0),
      startedAt: typeof record.startedAt === 'string' ? record.startedAt : null,
      activeDurationSec: numberOr(record.activeDurationSec, 0),
      lastResumedAt:
        typeof record.lastResumedAt === 'string' ? record.lastResumedAt : null,
      createdAt,
      updatedAt: stringOr(record.updatedAt, createdAt),
    },
  };
}

/**
 * Keeps the record as it was before an upgrade replaces it, in the form the
 * store writes (`{ state, version }`).
 *
 * An existing backup is never replaced: if an upgrade runs twice, the first
 * copy is the original. Failures are swallowed, because a failed backup must
 * not stop the upgrade (see the note at the top of this file).
 */
export async function backUpOnce(
  key: string,
  state: unknown,
  version: number,
): Promise<void> {
  try {
    if ((await Storage.getItem(key)) !== null) return;
    await Storage.setItem(key, JSON.stringify({ state, version }));
  } catch {
    // Nothing to do: the upgrade itself keeps every record.
  }
}
