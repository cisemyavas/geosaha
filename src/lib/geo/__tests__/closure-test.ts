import {
  MAX_CLOSURE_RADIUS_M,
  effectiveClosureRadiusM,
  evaluateClosure,
  type ClosureInput,
} from '../closure';

/** A walk that satisfies every condition, for tests to vary one field of. */
const VALID: ClosureInput = {
  distanceToStartM: 2,
  maxDistanceFromStartM: 60,
  walkedM: 220,
  closureRadiusM: 5,
  accuracyM: 2,
};

describe('effectiveClosureRadiusM', () => {
  it('keeps the configured radius when the fix is precise', () => {
    expect(effectiveClosureRadiusM(5, 2)).toBe(5);
  });

  it('widens to twice the accuracy when the fix is imprecise', () => {
    expect(effectiveClosureRadiusM(5, 3.5)).toBe(7);
  });

  it('never widens past 8 m', () => {
    expect(MAX_CLOSURE_RADIUS_M).toBe(8);
    expect(effectiveClosureRadiusM(5, 6)).toBe(8);
    expect(effectiveClosureRadiusM(5, 100)).toBe(8);
  });

  it('falls back to the configured radius when accuracy is unknown', () => {
    expect(effectiveClosureRadiusM(5, null)).toBe(5);
  });
});

describe('evaluateClosure', () => {
  it('allows closing once all three conditions hold', () => {
    const result = evaluateClosure(VALID);
    expect(result.allowed).toBe(true);
    expect(result.reason).toBeNull();
  });

  it('blocks a walk that never went 10 m from the start', () => {
    const result = evaluateClosure({ ...VALID, maxDistanceFromStartM: 9 });
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('tooCloseToStart');
  });

  it('blocks a walk shorter than 20 m', () => {
    const result = evaluateClosure({ ...VALID, walkedM: 19 });
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('notWalkedEnough');
  });

  it('blocks closing while still away from the start', () => {
    const result = evaluateClosure({ ...VALID, distanceToStartM: 40 });
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('notBackAtStart');
  });

  it('allows closing at a distance the widened radius covers', () => {
    // 6.5 m is outside the configured 5 m but inside 2 x 3.5 m of accuracy.
    const result = evaluateClosure({
      ...VALID,
      distanceToStartM: 6.5,
      accuracyM: 3.5,
    });
    expect(result.allowed).toBe(true);
    expect(result.effectiveRadiusM).toBe(7);
  });

  it('never closes from farther than 8 m, however poor the fix', () => {
    const result = evaluateClosure({
      ...VALID,
      distanceToStartM: 9,
      accuracyM: 15,
    });
    expect(result.reason).toBe('notBackAtStart');
  });

  it('reports the radius it applied even when it blocks', () => {
    const result = evaluateClosure({ ...VALID, distanceToStartM: 40 });
    expect(result.effectiveRadiusM).toBe(5);
  });

  it('checks distance from start before total walked', () => {
    // Both fail; the surveyor should hear the first condition first.
    const result = evaluateClosure({
      ...VALID,
      maxDistanceFromStartM: 5,
      walkedM: 10,
    });
    expect(result.reason).toBe('tooCloseToStart');
  });

  it('accepts a walk exactly on the thresholds', () => {
    const result = evaluateClosure({
      ...VALID,
      maxDistanceFromStartM: 10,
      walkedM: 20,
      distanceToStartM: 5,
    });
    expect(result.allowed).toBe(true);
  });
});
