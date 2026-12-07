import { distanceM, offsetByMeters, type GpsSample } from '@/lib/geo';
import { ANKARA } from '@/test-support/fixtures';

import {
  cornerFromStop,
  isNewCorner,
  STOP_MAX_READINGS,
  trackStop,
  type StopEvent,
  type StopTracker,
} from '../autoCorner';

const BASE_MS = Date.parse('2026-12-04T09:00:00.000Z');

/** A reading `east` metres from the origin, `second` seconds in. */
function reading(east: number, second: number, accuracyM = 4): GpsSample {
  return {
    ...offsetByMeters(ANKARA, east, 0),
    accuracyM,
    altitudeM: null,
    timestamp: BASE_MS + second * 1000,
  };
}

/** Feeds readings in order and lists the events they raised. */
function run(readings: readonly GpsSample[]): {
  events: (StopEvent | null)[];
  tracker: StopTracker | null;
} {
  let tracker: StopTracker | null = null;
  const events: (StopEvent | null)[] = [];
  for (const sample of readings) {
    const step = trackStop(tracker, sample);
    tracker = step.tracker;
    events.push(step.event);
  }
  return { events, tracker };
}

describe('trackStop', () => {
  it('marks a corner after three seconds standing still', () => {
    const { events } = run([0, 1, 2, 3].map((second) => reading(0.3 * second, second)));
    expect(events).toEqual([null, null, null, 'stopped']);
  });

  it('never stops a surveyor walking at an ordinary pace', () => {
    const walk = Array.from({ length: 20 }, (_, second) => reading(1.2 * second, second));
    expect(run(walk).events.every((event) => event === null)).toBe(true);
  });

  it('counts the stop from the moment the walk slowed to a halt', () => {
    // Walking, then standing at 12 m from second 10 on.
    const walk = Array.from({ length: 10 }, (_, second) => reading(1.2 * second, second));
    const stand = [10, 11, 12, 13].map((second) => reading(12, second));
    const { events } = run([...walk, ...stand]);
    expect(events.indexOf('stopped')).toBe(walk.length + 3);
  });

  it('refines the corner while the surveyor keeps standing, then says when they leave', () => {
    const stand = [0, 1, 2, 3, 4, 5].map((second) => reading(0, second));
    const { events } = run([...stand, reading(6, 6)]);
    expect(events).toEqual([null, null, null, 'stopped', 'refined', 'refined', 'left']);
  });

  it('tolerates the jitter of a phone held still once stopped', () => {
    const stand = [0, 1, 2, 3].map((second) => reading(0, second));
    const { events } = run([...stand, reading(3, 4), reading(-3, 5)]);
    expect(events.slice(4)).toEqual(['refined', 'refined']);
  });

  it('stops collecting after enough readings', () => {
    const stand = Array.from({ length: STOP_MAX_READINGS + 5 }, (_, second) =>
      reading(0, second),
    );
    const { tracker, events } = run(stand);
    expect(tracker?.samples).toHaveLength(STOP_MAX_READINGS);
    expect(events.at(-1)).toBeNull();
  });
});

describe('cornerFromStop', () => {
  it('averages the readings into a corner timed at the start of the stop', () => {
    const samples = [reading(-0.5, 0), reading(0.5, 1), reading(0, 2), reading(0, 3)];
    const corner = cornerFromStop(samples, 'c1', 10);

    expect(corner?.id).toBe('c1');
    expect(corner?.role).toBe('corner');
    expect(corner?.sampleCount).toBe(4);
    expect(corner?.capturedAt).toBe('2026-12-04T09:00:00.000Z');
    expect(distanceM(corner ?? ANKARA, ANKARA)).toBeLessThan(0.2);
  });

  it('makes nothing from no readings', () => {
    expect(cornerFromStop([], 'c1', 10)).toBeNull();
  });
});

describe('isNewCorner', () => {
  const start = ANKARA;
  const far = offsetByMeters(ANKARA, 30, 0);

  it('accepts a corner away from the start and the last corner', () => {
    expect(isNewCorner(far, start, null)).toBe(true);
    expect(isNewCorner(far, start, offsetByMeters(ANKARA, 30, 20))).toBe(true);
  });

  it('leaves the start, where the walk begins and ends, to the start point', () => {
    expect(isNewCorner(offsetByMeters(ANKARA, 3, 0), start, null)).toBe(false);
  });

  it('still marks a corner a few metres from the start of a small parcel', () => {
    expect(isNewCorner(offsetByMeters(ANKARA, 5, 0), start, null)).toBe(true);
  });

  it('does not repeat the corner just made', () => {
    expect(isNewCorner(far, start, offsetByMeters(ANKARA, 32, 0))).toBe(false);
  });

  it('takes a stop inside the closure circle, once the area can close, for the way back', () => {
    // Back at the flag the GPS may have drifted a few metres from the start
    // point; standing there to press Alanı Kapat is not a new corner.
    expect(isNewCorner(offsetByMeters(ANKARA, 6, 0), start, far, 8)).toBe(false);
  });

  it('still marks a corner outside the closure circle when the area can close', () => {
    expect(isNewCorner(offsetByMeters(ANKARA, 9, 0), start, far, 8)).toBe(true);
  });
});
