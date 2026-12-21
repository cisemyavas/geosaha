import { locationProblem } from '@/features/location/problem';
import type { FixWait, LocationStatus } from '@/features/location/useLiveLocation';
import { STOP_MIN_MS } from '@/features/measure/autoCorner';
import { MEASURE_CONFIG } from '@/features/measure/config';
import type { MeasureEvent } from '@/features/measure/corners';
import { t } from '@/i18n';
import { formatDistanceShort } from '@/lib/format';
import {
  MIN_DISTANCE_FROM_START_M,
  MIN_WALKED_M,
  type ClosureResult,
} from '@/lib/geo';
import type { DraftPhase } from '@/types/domain';

/** Picks the card's icon; the text always says the same thing in words. */
export type GuideKind = 'step' | 'busy' | 'problem' | 'searching' | 'offline';

export type GuideAction = {
  label: string;
  /** True when only the Settings app can fix it; otherwise it retries. */
  opensSettings: boolean;
};

export type GuideMessage = {
  text: string;
  kind: GuideKind;
  /** Only for a location problem the surveyor can fix from the card. */
  action?: GuideAction;
};

/** One message at a time, plus the small internet line under it. */
export type Guide = {
  message: GuideMessage | null;
  footnote: string | null;
};

export type GuideLocation = {
  status: LocationStatus;
  canAskAgain: boolean;
  waiting: FixWait | null;
  /** The fix is worse than the accuracy threshold. */
  weak: boolean;
};

type MeasureGuideInput = {
  location: GuideLocation;
  offline: boolean;
  phase: DraftPhase;
  /** A point is being sampled right now. */
  sampling: boolean;
  /** Sampling has run past its minimum and waits for the fix to settle. */
  settling: boolean;
  /** A point whose fix never settled waits for "Yine de Kaydet" or a redo. */
  pending: boolean;
  event: MeasureEvent | null;
  editingPoints: boolean;
  /** In review, the first reason the measurement cannot be saved. */
  blockingIssue: string | null;
  /** In review, no side has been picked yet for the area just finished. */
  sideMissing: boolean;
};

export type QuadGuideInput = MeasureGuideInput & {
  cornerCount: number;
  reordered: boolean;
  /** Areas of the region already finished with Alan Ekle. */
  finishedParts: number;
};

export type FreeGuideInput = MeasureGuideInput & {
  /** Areas of the region already finished with Alan Ekle. */
  finishedParts: number;
  closure: ClosureResult;
  distanceToStartM: number | null;
};

/** The corner capture's limits, as the card says them. */
const CAPTURE_MIN_S = MEASURE_CONFIG.cornerCapture.minMs / 1000;
const CAPTURE_MAX_S = MEASURE_CONFIG.cornerCapture.maxMs / 1000;

/** How long a free-mode corner takes to mark by standing still. */
const STOP_S = STOP_MIN_MS / 1000;

function step(text: string): GuideMessage {
  return { text, kind: 'step' };
}

/** Location comes first: no instruction helps while the phone cannot find itself. */
function locationMessage(
  location: GuideLocation,
  offline: boolean,
  withProblems: boolean,
): GuideMessage | null {
  if (withProblems) {
    const problem = locationProblem(location.status, location.canAskAgain);
    if (problem) {
      return {
        text: problem.body,
        kind: 'problem',
        action: { label: problem.action, opensSettings: problem.opensSettings },
      };
    }
  }
  if (location.waiting === 'searching') {
    return { text: t.guide.searching, kind: 'searching' };
  }
  if (location.waiting === 'slow') {
    return {
      text: offline ? t.guide.slowOffline : t.guide.slowOnline,
      kind: 'searching',
    };
  }
  return null;
}

/**
 * Adds the internet line. Before measuring, the missing map imagery is the
 * news; once measuring, a short line says nothing is lost.
 */
function withInternetNote(
  message: GuideMessage | null,
  offline: boolean,
  measuring: boolean,
): Guide {
  if (!offline) return { message, footnote: null };

  const note = measuring ? t.guide.offlineDuring : t.guide.offlineBefore;
  if (!message) return { message: { text: note, kind: 'offline' }, footnote: null };
  // The slow-fix message already names the missing internet as the cause.
  if (message.text === t.guide.slowOffline) return { message, footnote: null };
  return { message, footnote: note };
}

/**
 * The main map's card: only the location search and the internet, since the
 * map has no steps to explain. A blocked location has its own notice there,
 * with its button down in thumb reach.
 */
export function mapGuide(location: GuideLocation, offline: boolean): Guide {
  return withInternetNote(locationMessage(location, offline, false), offline, false);
}

function reviewStep(
  input: MeasureGuideInput,
  done: string,
  reorderedText: string | null,
  sideNeeded: string,
): GuideMessage {
  if (input.editingPoints) return step(t.guide.editing);
  if (input.blockingIssue) {
    return { text: t.guide.cannotSave(input.blockingIssue), kind: 'problem' };
  }
  // The buttons that move on wait for the side, so it is asked for first.
  if (input.sideMissing) return step(sideNeeded);
  return step(reorderedText ?? done);
}

/**
 * Quad mode's save button: a region of several areas is saved together. The
 * panel and the card both take the label from here so they never disagree.
 */
export function quadSaveLabel(finishedParts: number): string {
  return finishedParts > 0 ? t.measure.saveTogether : t.measure.save;
}

function samplingMessage(
  input: MeasureGuideInput,
  samplingText: string,
): GuideMessage | null {
  if (!input.sampling) return null;
  return {
    text: input.settling ? t.guide.settling : samplingText,
    kind: 'busy',
  };
}

/** Events that need the surveyor to act, said before a weak fix. */
function eventAlert(event: MeasureEvent | null): GuideMessage | null {
  switch (event) {
    case 'captureFailed':
      return { text: t.guide.captureFailed, kind: 'problem' };
    case 'trackGap':
      return { text: t.guide.trackGap, kind: 'problem' };
    default:
      return null;
  }
}

/**
 * The shared order of the measuring card: location, then the point being
 * sampled, then a point held back, then a failed capture or time away from
 * the app, then a weak fix, and only then the step. Location and signal
 * matter only while a point can still be taken.
 */
function measureGuide(
  input: MeasureGuideInput,
  samplingText: string,
  weakText: string,
  current: GuideMessage,
): Guide {
  const capturing = input.phase === 'ready' || input.phase === 'measuring';

  const message =
    (capturing ? locationMessage(input.location, input.offline, true) : null) ??
    samplingMessage(input, samplingText) ??
    (input.pending
      ? { text: t.guide.notSettled(CAPTURE_MAX_S), kind: 'problem' as const }
      : null) ??
    eventAlert(input.event) ??
    (capturing && input.location.weak
      ? { text: weakText, kind: 'problem' as const }
      : null) ??
    current;

  return withInternetNote(message, input.offline, input.phase !== 'ready');
}

export function quadGuide(input: QuadGuideInput): Guide {
  return measureGuide(
    input,
    t.guide.cornerSampling(CAPTURE_MIN_S),
    t.guide.weakSignal,
    quadStep(input),
  );
}

function quadStep(input: QuadGuideInput): GuideMessage {
  switch (input.phase) {
    case 'ready':
      return step(t.guide.quadReady);
    case 'review':
      return reviewStep(
        input,
        input.finishedParts > 0
          ? t.guide.regionDone(input.finishedParts + 1)
          : t.guide.quadDone,
        input.reordered
          ? t.guide.reordered(quadSaveLabel(input.finishedParts))
          : null,
        t.guide.quadSideNeeded(input.finishedParts + 1),
      );
    case 'measuring':
    case 'paused':
      if (input.event === 'cornerRemoved') return step(t.guide.cornerRemoved);
      if (input.cornerCount === 0) {
        return step(
          input.finishedParts > 0
            ? t.guide.nextPartFirstCorner(input.finishedParts)
            : t.guide.quadFirstCorner,
        );
      }
      return step(t.guide.quadNextCorner(input.cornerCount));
  }
}

export function freeGuide(input: FreeGuideInput): Guide {
  // Only the start point is sampled by hand; corners mark themselves. A weak
  // fix before Başlat is waited out, while walking it only means slowing down:
  // weak readings are skipped and the walk goes on.
  return measureGuide(
    input,
    t.guide.startSampling(CAPTURE_MIN_S),
    input.phase === 'measuring' ? t.guide.weakWalking : t.guide.weakSignal,
    freeStep(input),
  );
}

function freeStep(input: FreeGuideInput): GuideMessage {
  switch (input.phase) {
    case 'ready':
      return step(
        input.finishedParts > 0
          ? t.guide.nextPartStart(input.finishedParts)
          : t.guide.freeReady,
      );
    case 'paused':
      return { text: t.guide.paused, kind: 'problem' };
    case 'review':
      return reviewStep(
        input,
        input.finishedParts > 0
          ? t.guide.regionDone(input.finishedParts + 1)
          : t.guide.freeDone,
        null,
        input.finishedParts > 0
          ? t.guide.quadSideNeeded(input.finishedParts + 1)
          : t.guide.freeSideNeeded,
      );
    case 'measuring':
      // Back at the start beats the corner news: closing is the next step.
      if (!input.closure.allowed && input.event === 'cornerAdded') {
        return step(t.guide.cornerAdded);
      }
      return step(closureText(input.closure, input.distanceToStartM));
  }
}

/** What still has to happen before the walk can be closed. */
function closureText(
  closure: ClosureResult,
  distanceToStartM: number | null,
): string {
  const walk = t.guide.walkBoundary(STOP_S);
  switch (closure.reason) {
    case 'tooCloseToStart':
      return `${walk} ${t.closure.tooCloseToStart(MIN_DISTANCE_FROM_START_M)}`;
    case 'notWalkedEnough':
      return `${walk} ${t.closure.notWalkedEnough(MIN_WALKED_M)}`;
    case 'notBackAtStart':
      return distanceToStartM === null
        ? `${walk} ${t.closure.notBackAtStart}`
        : t.guide.walkBack(formatDistanceShort(distanceToStartM));
    case null:
      return t.guide.closeReady;
  }
}
