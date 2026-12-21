import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Alert } from 'react-native';

import { useLocation } from '@/features/location';
import { t } from '@/i18n';
import { formatDistanceShort } from '@/lib/format';
import {
  distanceM,
  evaluateClosure,
  isJump,
  smoothFix,
  validatePolygon,
  type ClosureResult,
  type LatLng,
  type SmoothState,
} from '@/lib/geo';
import { createId } from '@/lib/id';
import { useDraftStore } from '@/store';
import type { AreaPart, Point } from '@/types/domain';

import {
  cornerFromStop,
  isNewCorner,
  STOP_LEAVE_M,
  trackStop,
  type StopTracker,
} from './autoCorner';
import { MEASURE_CONFIG } from './config';
import type { MeasureEvent } from './corners';
import {
  buildFreePolygon,
  freeWalkStats,
  partTrack,
  type FreeWalkStats,
} from './freePolygon';
import { hapticError, hapticSuccess, hapticTick } from './haptics';
import { evaluateTrackPoint } from './trackRecorder';
import { useAutoPause } from './useAutoPause';
import type { SamplingProgress } from './useGpsAveraging';
import { usePointCapture } from './usePointCapture';
import { confirmValid } from './useSaveMeasurement';

/**
 * How long the card says a corner was just marked, counted from when the
 * surveyor stopped there. Walking on ends it sooner.
 */
const CORNER_NOTICE_MS = 60_000;

/** The last good position of the walk, for the end of the trail. */
type Latest = LatLng & { accuracyM: number; timestamp: number };

/** The corner marked last; corners are only ever appended while walking. */
function latestCorner(points: readonly Point[]): Point | null {
  return points.filter((point) => point.role === 'corner').at(-1) ?? null;
}

/**
 * The closing rule for the walk so far: what the card shows, and what a stop
 * near the start is checked against.
 */
function closureOf(
  stats: FreeWalkStats,
  distanceToStartM: number | null,
  accuracyM: number | null,
): ClosureResult {
  return evaluateClosure({
    distanceToStartM: distanceToStartM ?? Number.POSITIVE_INFINITY,
    maxDistanceFromStartM: stats.maxDistanceFromStartM,
    walkedM: stats.walkedM,
    closureRadiusM: MEASURE_CONFIG.closureRadiusM,
    accuracyM,
  });
}

export type FreeMeasure = {
  /** Start point and corners while walking; polygon vertices after closing. */
  points: Point[];
  startPoint: Point | null;
  validation: ReturnType<typeof validatePolygon>;
  /** The start point being sampled; corners need no button. */
  progress: SamplingProgress | null;
  /** A start point whose fix never settled, waiting for the surveyor. */
  pending: Point | null;
  /** The latest thing the guide card has to say. */
  event: MeasureEvent | null;

  /** Null until there is a start point and a fix. */
  distanceToStartM: number | null;
  closure: ClosureResult;
  /**
   * The gap "Düz Çizgiyle Kapat" would bridge, in metres. Null unless the
   * walk is long enough to close and only the way back is missing.
   */
  straightGapM: number | null;

  /** 'measuring' | 'paused' | 'review' mirrored from the draft. */
  closed: boolean;

  /** Takes the start point, then begins recording; also redoes a held one. */
  start: () => Promise<void>;
  /** Saves a held start point as it is ("Yine de Kaydet"). */
  acceptPending: () => void;
  pause: () => void;
  resume: () => void;
  closeArea: () => void;
  /** Asks first, then closes with a straight line back to the start. */
  closeStraight: () => void;
  movePoint: (pointId: string, latitude: number, longitude: number) => void;

  /** Areas of the region already finished, each with its side. */
  finishedParts: AreaPart[];
  /**
   * "Alan Ekle": checks the closed area as Kaydet would, keeps it with its
   * side, and waits for Başlat at the next area's start. Waits for the side.
   */
  addPart: () => void;
  /** Goes back to the last finished area, before the next one is started. */
  cancelAddPart: () => void;
};

/**
 * Drives free mode. The walk records itself from the shared location
 * subscription: the trail every two metres, and a corner wherever the
 * surveyor stands still for a few seconds, so there is no button to press
 * on the way. The area closes once all three of the closing conditions hold,
 * or with a straight line back to the start when the surveyor cannot return.
 */
export function useFreeMeasure(): FreeMeasure {
  const draft = useDraftStore((state) => state.draft);
  const beginMeasuring = useDraftStore((state) => state.beginMeasuring);
  const addPoint = useDraftStore((state) => state.addPoint);
  const updatePoint = useDraftStore((state) => state.updatePoint);
  const setPoints = useDraftStore((state) => state.setPoints);
  const setPhase = useDraftStore((state) => state.setPhase);
  const addTrackPoint = useDraftStore((state) => state.addTrackPoint);
  const movePoint = useDraftStore((state) => state.movePoint);
  const pauseDraft = useDraftStore((state) => state.pause);
  const resumeDraft = useDraftStore((state) => state.resume);
  const flush = useDraftStore((state) => state.flush);
  const startNextPart = useDraftStore((state) => state.startNextPart);
  const reopenLastPart = useDraftStore((state) => state.reopenLastPart);

  const { fix } = useLocation();

  // The measuring screen runs this hook in both modes; only a free walk
  // records anything. Quad mode has corners, not a trail.
  const free = draft?.mode === 'free';
  const gapNotice = useAutoPause(free);

  const storedPoints = draft?.points;
  const points = useMemo(() => storedPoints ?? [], [storedPoints]);
  const track = useMemo(() => draft?.track ?? [], [draft?.track]);
  const phase = draft?.phase ?? 'ready';
  const closed = phase === 'review';
  const recording = free && phase === 'measuring';

  const startPoint = useMemo(
    () => points.find((point) => point.role === 'start') ?? null,
    [points],
  );

  const lastCorner = useMemo(() => latestCorner(points), [points]);

  const parts = draft?.parts;
  const finishedParts = useMemo(() => parts ?? [], [parts]);
  const side = draft?.side ?? null;

  // Recomputed when the trail grows, which is at most once a second. Only
  // the area being walked counts, not the ones finished before it.
  const stats = useMemo(
    () => freeWalkStats(partTrack(track, startPoint), startPoint),
    [track, startPoint],
  );

  const distanceToStartM = useMemo(() => {
    if (!startPoint || !fix) return null;
    return distanceM(startPoint, fix);
  }, [startPoint, fix]);

  const closure = useMemo(
    () => closureOf(stats, distanceToStartM, fix?.accuracyM ?? null),
    [stats, distanceToStartM, fix?.accuracyM],
  );

  const straightGapM =
    recording && closure.reason === 'notBackAtStart' ? distanceToStartM : null;

  const validation = useMemo(
    () =>
      validatePolygon({
        points,
        mode: 'free',
        accuracies: points.map((point) => point.accuracyM),
        accuracyThresholdM: MEASURE_CONFIG.accuracyThresholdM,
      }),
    [points],
  );

  // Buzz once, on entering the closure circle, rather than on every fix.
  const wasAllowed = useRef(false);
  useEffect(() => {
    if (closure.allowed && !wasAllowed.current) hapticSuccess();
    wasAllowed.current = closure.allowed;
  }, [closure.allowed]);

  // The walk records itself: nothing is recorded while paused, in review or
  // in quad mode. Each step starts afresh with every measuring span.
  //
  // A reading first has to be believable: a jump faster than walking is
  // dropped and the walk goes on. It is then smoothed by its accuracy, so a
  // single poor reading cannot put a spike in the boundary.
  const filter = useRef<SmoothState | null>(null);
  const stop = useRef<StopTracker | null>(null);
  const stopCornerId = useRef<string | null>(null);
  const latest = useRef<Latest | null>(null);
  useEffect(() => {
    if (!recording) {
      filter.current = null;
      stop.current = null;
      stopCornerId.current = null;
      latest.current = null;
      return;
    }
    if (!fix) return;

    const current = useDraftStore.getState().draft;
    if (!current) return;

    if (isJump(fix, filter.current)) return;
    const smoothed = smoothFix(filter.current, fix);
    filter.current = smoothed;

    // A very weak reading is skipped, for the trail and for corners alike.
    // The gap it leaves is drawn dashed rather than hidden.
    const { accuracyM } = fix;
    if (accuracyM === null || accuracyM > MEASURE_CONFIG.accuracyThresholdM) {
      return;
    }
    const reading: Latest = {
      latitude: smoothed.latitude,
      longitude: smoothed.longitude,
      accuracyM,
      timestamp: fix.timestamp,
    };
    latest.current = reading;

    const decision = evaluateTrackPoint(
      reading,
      current.track.at(-1) ?? null,
      MEASURE_CONFIG.accuracyThresholdM,
    );
    if (decision.record) {
      addTrackPoint({
        latitude: reading.latitude,
        longitude: reading.longitude,
        accuracyM,
        recordedAt: new Date(reading.timestamp).toISOString(),
      });
    }

    // Corners come from the raw readings: the smoothed trail lags, which
    // would keep a surveyor waiting longer than the card says.
    const step = trackStop(stop.current, fix);
    stop.current = step.tracker;

    if (step.event === 'stopped') {
      const id = createId();
      const corner = cornerFromStop(
        step.tracker.samples,
        id,
        MEASURE_CONFIG.accuracyThresholdM,
      );
      const start = current.points.find((point) => point.role === 'start') ?? null;
      // Once the area can be closed, a stop inside the closure circle is the
      // surveyor back at the flag rather than a new corner.
      const closing = closureOf(
        freeWalkStats(partTrack(current.track, start), start),
        start ? distanceM(start, fix) : null,
        fix.accuracyM,
      );
      const arrivalRadiusM = closing.allowed ? closing.effectiveRadiusM : null;
      if (
        corner &&
        isNewCorner(corner, start, latestCorner(current.points), arrivalRadiusM)
      ) {
        addPoint(corner);
        stopCornerId.current = id;
        hapticSuccess();
      } else {
        stopCornerId.current = null;
      }
    } else if (step.event === 'refined' && stopCornerId.current) {
      // Standing longer averages the corner over more readings.
      const corner = cornerFromStop(
        step.tracker.samples,
        stopCornerId.current,
        MEASURE_CONFIG.accuracyThresholdM,
      );
      if (corner) updatePoint(corner);
    } else if (step.event === 'left') {
      stopCornerId.current = null;
      // The refinements were batched; the corner is final now.
      flush();
    }
  }, [recording, fix, addTrackPoint, addPoint, updatePoint, flush]);

  // Said in the card while the surveyor is still standing at the corner the
  // phone just buzzed for; walking on brings back the step.
  const cornerAdded = useMemo(() => {
    if (!recording || !lastCorner || !fix) return false;
    const sinceMs = fix.timestamp - Date.parse(lastCorner.capturedAt);
    return (
      sinceMs >= 0 &&
      sinceMs <= CORNER_NOTICE_MS &&
      distanceM(fix, lastCorner) <= STOP_LEAVE_M
    );
  }, [recording, lastCorner, fix]);

  // The spot where Başlat is pressed becomes the start point, taken as
  // carefully as a quad corner.
  const commitStart = useCallback(
    (point: Point) => {
      addPoint(point);
      beginMeasuring();
      hapticSuccess();
    },
    [addPoint, beginMeasuring],
  );
  const startCapture = usePointCapture(
    'start',
    MEASURE_CONFIG.cornerCapture,
    commitStart,
  );

  const pause = useCallback(() => {
    pauseDraft();
    // Pending trail points are written out now, as the spec requires.
    flush();
    hapticTick();
  }, [pauseDraft, flush]);

  const resume = useCallback(() => {
    resumeDraft();
    hapticTick();
  }, [resumeDraft]);

  /**
   * Ends the walk: the trail runs on to where the surveyor stands, and the
   * polygon closes from there straight back to the start.
   */
  const finish = useCallback(() => {
    const before = useDraftStore.getState().draft;
    if (!before) return;

    // The last trail point can be a couple of metres behind; the walk ends
    // where Alanı Kapat was pressed.
    const end = latest.current;
    const tail = before.track.at(-1);
    if (end && (!tail || Date.parse(tail.recordedAt) < end.timestamp)) {
      addTrackPoint({
        latitude: end.latitude,
        longitude: end.longitude,
        accuracyM: end.accuracyM,
        recordedAt: new Date(end.timestamp).toISOString(),
      });
    }

    const current = useDraftStore.getState().draft ?? before;
    const start = current.points.find((point) => point.role === 'start') ?? null;
    const polygon = buildFreePolygon({
      marked: current.points,
      track: partTrack(current.track, start),
      toleranceM: MEASURE_CONFIG.simplifyToleranceM,
    });

    setPoints(polygon);
    setPhase('review');
    flush();
    hapticSuccess();
  }, [addTrackPoint, setPoints, setPhase, flush]);

  const closeArea = useCallback(() => {
    if (!closure.allowed) {
      hapticError();
      return;
    }
    finish();
  }, [closure.allowed, finish]);

  // So the work is not lost when the start cannot be reached: the gap is
  // named in metres before anything is drawn across it.
  const closeStraight = useCallback(() => {
    if (straightGapM === null) {
      hapticError();
      return;
    }
    Alert.alert(
      t.measure.closeStraightTitle,
      t.measure.closeStraightBody(formatDistanceShort(straightGapM)),
      [
        { text: t.common.cancel, style: 'cancel' },
        { text: t.measure.closeStraight, onPress: finish },
      ],
    );
  }, [straightGapM, finish]);

  const addPart = useCallback(() => {
    if (!closed || side === null) return;
    // A finished area cannot be changed on this screen once the next one
    // starts, so it has to pass the same check as the save.
    confirmValid(validation, t.measure.addPartAnyway, () => {
      startNextPart();
      hapticSuccess();
    });
  }, [closed, side, validation, startNextPart]);

  const cancelAddPart = useCallback(() => {
    if (phase !== 'ready' || points.length > 0 || finishedParts.length === 0) {
      return;
    }
    reopenLastPart();
    hapticTick();
  }, [phase, points.length, finishedParts.length, reopenLastPart]);

  // One thing at a time in the card: a failed start, then the time away
  // from the app, then a corner just marked.
  const event: MeasureEvent | null = startCapture.failed
    ? 'captureFailed'
    : recording && gapNotice
      ? 'trackGap'
      : cornerAdded
        ? 'cornerAdded'
        : null;

  return {
    points,
    startPoint,
    validation,
    progress: startCapture.progress,
    pending: startCapture.pending,
    event,
    distanceToStartM,
    closure,
    straightGapM,
    closed,
    start: startCapture.take,
    acceptPending: startCapture.acceptPending,
    pause,
    resume,
    closeArea,
    closeStraight,
    movePoint,
    finishedParts,
    addPart,
    cancelAddPart,
  };
}
