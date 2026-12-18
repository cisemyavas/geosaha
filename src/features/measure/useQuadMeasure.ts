import { useCallback, useMemo, useState } from 'react';

import { t } from '@/i18n';
import { orderCornersByAngle, validatePolygon } from '@/lib/geo';
import { useDraftStore } from '@/store';
import type { AreaPart, Point } from '@/types/domain';

import { MEASURE_CONFIG } from './config';
import { withoutLastCaptured, type MeasureEvent } from './corners';
import { hapticSuccess, hapticTick, hapticWarning } from './haptics';
import { usePointCapture } from './usePointCapture';
import type { SamplingProgress } from './useGpsAveraging';
import { confirmValid } from './useSaveMeasurement';

/** The spec fixes quad mode at exactly four corners. */
export const QUAD_CORNER_COUNT = 4;

export type QuadMeasure = {
  /** Corners of the area being measured now. */
  corners: Point[];
  /** Areas of the region already finished with Alan Ekle, drawn but fixed. */
  finishedParts: AreaPart[];
  validation: ReturnType<typeof validatePolygon>;
  /** Non-null while a corner is being sampled. */
  progress: SamplingProgress | null;
  /** A corner whose fix never settled, waiting for the surveyor's decision. */
  pending: Point | null;
  /** True once the fourth corner has changed the corner order, until redone. */
  reordered: boolean;
  /** The latest thing the guide card has to say; cleared by the next corner. */
  event: MeasureEvent | null;
  /** All four corners are in and the draft is in review. */
  complete: boolean;
  /** Begins the measurement. Deliberately does not mark a corner. */
  start: () => void;
  /** Samples the next corner; also redoes a held one. */
  markCorner: () => Promise<void>;
  /** Saves a held corner as it is ("Yine de Kaydet"). */
  acceptPending: () => void;
  undoLastCorner: () => void;
  /**
   * Review-phase action: drops the corner captured last and goes back to
   * measuring, so the surveyor walks to it and marks it again.
   */
  remeasureLastCorner: () => void;
  movePoint: (pointId: string, latitude: number, longitude: number) => void;
  /**
   * "Alan Ekle": checks the finished area as Kaydet would, keeps it with its
   * side, and starts the next area of the same region. Waits for the side.
   */
  addPart: () => void;
  /** Goes back to the last finished area, before its next one has a corner. */
  cancelAddPart: () => void;
};

/**
 * Drives quad mode on top of the persisted draft, so closing the app
 * mid-measurement loses nothing: the corners already taken are on disk and the
 * screen picks up from the stored phase.
 */
export function useQuadMeasure(): QuadMeasure {
  const draft = useDraftStore((state) => state.draft);
  const beginMeasuring = useDraftStore((state) => state.beginMeasuring);
  const addPoint = useDraftStore((state) => state.addPoint);
  const setPoints = useDraftStore((state) => state.setPoints);
  const setPhase = useDraftStore((state) => state.setPhase);
  const movePoint = useDraftStore((state) => state.movePoint);
  const startNextPart = useDraftStore((state) => state.startNextPart);
  const reopenLastPart = useDraftStore((state) => state.reopenLastPart);

  const [reordered, setReordered] = useState(false);
  const [removed, setRemoved] = useState(false);

  // Memoised so the empty-array fallback does not produce a new reference on
  // every render and re-run everything that depends on the corner list.
  const points = draft?.points;
  const corners = useMemo(() => points ?? [], [points]);
  const parts = draft?.parts;
  const finishedParts = useMemo(() => parts ?? [], [parts]);
  const side = draft?.side ?? null;

  const validation = useMemo(
    () =>
      validatePolygon({
        points: corners,
        mode: 'quad',
        // Accuracies travel separately from the coordinates, so the low-fix
        // warning only fires when they are actually passed.
        accuracies: corners.map((corner) => corner.accuracyM),
        accuracyThresholdM: MEASURE_CONFIG.accuracyThresholdM,
      }),
    [corners],
  );

  const commitCorner = useCallback(
    (point: Point) => {
      setRemoved(false);

      // A point taken on a poor fix is still kept — the surveyor chose it —
      // but the buzz is different so the difference is felt, not only seen.
      if (
        point.accuracyM !== null &&
        point.accuracyM > MEASURE_CONFIG.accuracyThresholdM
      ) {
        hapticWarning();
      } else {
        hapticSuccess();
      }

      const next = [...corners, point];
      if (next.length < QUAD_CORNER_COUNT) {
        addPoint(point);
        return;
      }

      // The fourth corner closes the polygon. Diagonal marking makes a bow tie
      // whose area is wrong, so the order is fixed here and reported.
      const ordered = orderCornersByAngle(next);
      setPoints(ordered.points);
      setPhase('review');
      setReordered(ordered.reordered);
    },
    [corners, addPoint, setPoints, setPhase],
  );

  const corner = usePointCapture(
    'corner',
    MEASURE_CONFIG.cornerCapture,
    commitCorner,
  );

  const start = useCallback(() => {
    beginMeasuring();
    hapticTick();
  }, [beginMeasuring]);

  const { take, reset } = corner;
  const markCorner = useCallback(async () => {
    if (corners.length >= QUAD_CORNER_COUNT) return;
    await take();
  }, [corners.length, take]);

  const undoLastCorner = useCallback(() => {
    if (corners.length === 0) return;
    // After a redo the list is in angle order, so the last entry is not
    // necessarily the corner marked last.
    setPoints(withoutLastCaptured(corners));
    setRemoved(false);
    reset();
    hapticTick();
  }, [corners, setPoints, reset]);

  const remeasureLastCorner = useCallback(() => {
    if (corners.length === 0) return;
    setPoints(withoutLastCaptured(corners));
    setPhase('measuring');
    setReordered(false);
    setRemoved(true);
    reset();
    hapticTick();
  }, [corners, setPoints, setPhase, reset]);

  const addPart = useCallback(() => {
    if (corners.length < QUAD_CORNER_COUNT || side === null) return;
    // A part cannot be changed on this screen once the next one starts, so
    // it has to pass the same check as the save.
    confirmValid(validation, t.measure.addPartAnyway, () => {
      startNextPart();
      setReordered(false);
      setRemoved(false);
      reset();
      hapticSuccess();
    });
  }, [corners.length, side, validation, startNextPart, reset]);

  const cancelAddPart = useCallback(() => {
    if (corners.length > 0 || finishedParts.length === 0) return;
    reopenLastPart();
    setRemoved(false);
    reset();
    hapticTick();
  }, [corners.length, finishedParts.length, reopenLastPart, reset]);

  return {
    corners,
    finishedParts,
    validation,
    progress: corner.progress,
    pending: corner.pending,
    reordered,
    event: corner.failed ? 'captureFailed' : removed ? 'cornerRemoved' : null,
    complete: draft?.phase === 'review',
    start,
    markCorner,
    acceptPending: corner.acceptPending,
    undoLastCorner,
    remeasureLastCorner,
    movePoint,
    addPart,
    cancelAddPart,
  };
}
