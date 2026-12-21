import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { createId } from '@/lib/id';
import type {
  Area,
  Draft,
  DraftPhase,
  MeasureMode,
  Point,
  Side,
  TrackPoint,
} from '@/types/domain';

import { movePointTo } from './useAreasStore';
import { STORAGE_KEYS } from './keys';
import {
  backUpOnce,
  migrateDraftFromV1,
  migrateDraftFromV2,
} from './migrations';
import { partId } from './parts';
import { createThrottledStorage, TRACK_WRITE_INTERVAL_MS } from './storage';

const draftStorage = createThrottledStorage(TRACK_WRITE_INTERVAL_MS);

/**
 * Version 2 has a name instead of the old form's fields, and parts; version 3
 * adds the surveyor's area ID and version 4 the sides of the parts.
 */
const DRAFT_VERSION = 4;

type DraftState = {
  draft: Draft | null;

  createDraft: (name: string, externalId: string, mode: MeasureMode) => void;
  beginMeasuring: () => void;
  setPhase: (phase: DraftPhase) => void;
  pause: () => void;
  resume: () => void;

  addPoint: (point: Point) => void;
  /**
   * Replaces a point with a newer reading of the same one, such as a free
   * mode corner averaged over more readings. Unlike `movePoint` it is not a
   * correction, and it is batched like the trail.
   */
  updatePoint: (point: Point) => void;
  movePoint: (pointId: string, latitude: number, longitude: number) => void;
  /** Replaces the whole list, after quad reordering or track simplification. */
  setPoints: (points: Point[]) => void;

  /** Sets the side of the part being measured now. */
  setSide: (side: Side) => void;

  /**
   * "Alan Ekle": the points being measured become a finished part of the
   * region with their side, and measuring starts over for the next one. Does
   * nothing until a side is picked.
   */
  startNextPart: () => void;
  /** Undoes `startNextPart` while the new part has no points yet. */
  reopenLastPart: () => void;

  /** Batched: with `updatePoint`, the only actions not written through at once. */
  addTrackPoint: (trackPoint: Omit<TrackPoint, 'segment'>) => void;

  discardDraft: () => void;

  /** Writes any batched track points now. */
  flush: () => void;
};

type PersistedDraft = Pick<DraftState, 'draft'>;

function nowIso(): string {
  return new Date().toISOString();
}

/** Total measured seconds, including the span currently running. */
export function draftActiveDurationSec(
  draft: Draft,
  now: number = Date.now(),
): number {
  const running = draft.lastResumedAt
    ? Math.max(0, (now - Date.parse(draft.lastResumedAt)) / 1000)
    : 0;
  return Math.round(draft.activeDurationSec + running);
}

/**
 * The Area a draft becomes when saved. The points being measured form the
 * last part, with the side picked for them; the walked track is stored
 * separately, so only its size is kept.
 */
export function areaFromDraft(draft: Draft, finishedAt: string): Area {
  const parts =
    draft.points.length > 0
      ? [
          ...draft.parts,
          {
            id: partId(draft.id, draft.parts.length + 1),
            points: draft.points,
            side: draft.side,
          },
        ]
      : draft.parts;

  return {
    id: draft.id,
    externalId: draft.externalId,
    name: draft.name,
    mode: draft.mode,
    parts,
    trackPointCount: draft.track.length,
    activeDurationSec: draftActiveDurationSec(draft, Date.parse(finishedAt)),
    startedAt: draft.startedAt ?? draft.createdAt,
    finishedAt,
    createdAt: finishedAt,
    updatedAt: finishedAt,
  };
}

export const useDraftStore = create<DraftState>()(
  persist(
    (set, get) => {
      /** Applies a change and writes it out at once. */
      const setNow = (updater: (draft: Draft) => Draft) => {
        const current = get().draft;
        if (!current) return;
        set({ draft: { ...updater(current), updatedAt: nowIso() } });
        draftStorage.flush();
      };

      return {
        draft: null,

        createDraft: (name, externalId, mode) => {
          const timestamp = nowIso();
          set({
            draft: {
              id: createId(),
              externalId,
              name,
              mode,
              phase: 'ready',
              parts: [],
              points: [],
              side: null,
              track: [],
              segment: 0,
              startedAt: null,
              activeDurationSec: 0,
              lastResumedAt: null,
              createdAt: timestamp,
              updatedAt: timestamp,
            },
          });
          draftStorage.flush();
        },

        beginMeasuring: () =>
          setNow((draft) => {
            const timestamp = nowIso();
            return {
              ...draft,
              phase: 'measuring',
              startedAt: draft.startedAt ?? timestamp,
              lastResumedAt: timestamp,
            };
          }),

        setPhase: (phase) => setNow((draft) => ({ ...draft, phase })),

        pause: () =>
          setNow((draft) => ({
            ...draft,
            phase: 'paused',
            activeDurationSec: draftActiveDurationSec(draft),
            lastResumedAt: null,
          })),

        resume: () =>
          setNow((draft) => ({
            ...draft,
            phase: 'measuring',
            lastResumedAt: nowIso(),
            segment: draft.segment + 1,
          })),

        addPoint: (point) =>
          setNow((draft) => ({ ...draft, points: [...draft.points, point] })),

        movePoint: (pointId, latitude, longitude) =>
          setNow((draft) => ({
            ...draft,
            points: draft.points.map((point) =>
              point.id === pointId
                ? movePointTo(point, latitude, longitude)
                : point,
            ),
          })),

        updatePoint: (point) => {
          const current = get().draft;
          if (!current) return;
          // No flush: the corner was written when it was made, and the throttled
          // storage coalesces these refinements.
          set({
            draft: {
              ...current,
              points: current.points.map((entry) =>
                entry.id === point.id ? point : entry,
              ),
              updatedAt: nowIso(),
            },
          });
        },

        setPoints: (points) => setNow((draft) => ({ ...draft, points })),

        setSide: (side) => setNow((draft) => ({ ...draft, side })),

        startNextPart: () =>
          setNow((draft) => {
            if (draft.points.length === 0 || draft.side === null) return draft;
            // A free walk stops until Başlat at the next area's start, so the
            // way there is not recorded, and its trail gets a segment of its
            // own. Quad mode goes straight on to the next corners.
            const free = draft.mode === 'free';
            return {
              ...draft,
              phase: free ? 'ready' : 'measuring',
              ...(free
                ? {
                    activeDurationSec: draftActiveDurationSec(draft),
                    lastResumedAt: null,
                    segment: draft.segment + 1,
                  }
                : {}),
              parts: [
                ...draft.parts,
                {
                  id: partId(draft.id, draft.parts.length + 1),
                  points: draft.points,
                  side: draft.side,
                },
              ],
              points: [],
              // The next part is picked for on its own.
              side: null,
            };
          }),

        reopenLastPart: () =>
          setNow((draft) => {
            const last = draft.parts.at(-1);
            if (!last || draft.points.length > 0) return draft;
            return {
              ...draft,
              phase: 'review',
              parts: draft.parts.slice(0, -1),
              points: last.points,
              side: last.side,
            };
          }),

        addTrackPoint: (trackPoint) => {
          const current = get().draft;
          if (!current) return;
          // No flush: the throttled storage coalesces these writes.
          set({
            draft: {
              ...current,
              track: [...current.track, { ...trackPoint, segment: current.segment }],
              updatedAt: nowIso(),
            },
          });
        },

        discardDraft: () => {
          set({ draft: null });
          draftStorage.flush();
        },

        flush: () => draftStorage.flush(),
      };
    },
    {
      name: STORAGE_KEYS.draft,
      version: DRAFT_VERSION,
      storage: createJSONStorage<PersistedDraft>(() => draftStorage.storage),
      partialize: (state): PersistedDraft => ({ draft: state.draft }),
      migrate: async (persisted, version): Promise<PersistedDraft> => {
        if (version >= DRAFT_VERSION) return persisted as PersistedDraft;
        // Versions 2 and 3 only lack fields added since: nothing to back up.
        if (version >= 2) return migrateDraftFromV2(persisted);
        await backUpOnce(STORAGE_KEYS.draftBackupV1, persisted, version);
        return migrateDraftFromV1(persisted);
      },
    },
  ),
);
