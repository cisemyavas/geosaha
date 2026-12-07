import { accuracyLevel, GOOD_ACCURACY_M } from '../accuracy';

const THRESHOLD = 10;

describe('accuracyLevel', () => {
  it('is unknown without a reading', () => {
    expect(accuracyLevel(null, THRESHOLD)).toBe('unknown');
  });

  it('is unknown for a non-finite reading', () => {
    expect(accuracyLevel(Number.NaN, THRESHOLD)).toBe('unknown');
    expect(accuracyLevel(Number.POSITIVE_INFINITY, THRESHOLD)).toBe('unknown');
  });

  it('is good at or below the good bound', () => {
    expect(accuracyLevel(1, THRESHOLD)).toBe('good');
    expect(accuracyLevel(GOOD_ACCURACY_M, THRESHOLD)).toBe('good');
  });

  it('is fair between the good bound and the threshold', () => {
    expect(accuracyLevel(GOOD_ACCURACY_M + 0.1, THRESHOLD)).toBe('fair');
    expect(accuracyLevel(THRESHOLD, THRESHOLD)).toBe('fair');
  });

  it('is poor above the threshold', () => {
    expect(accuracyLevel(THRESHOLD + 0.1, THRESHOLD)).toBe('poor');
    expect(accuracyLevel(80, THRESHOLD)).toBe('poor');
  });

  it('respects a threshold tightened below the good bound', () => {
    // A surveyor demanding 3 m still sees 4 m as good: the fixed 5 m bound
    // wins, so the badge never calls a 4 m fix poor.
    expect(accuracyLevel(4, 3)).toBe('good');
    expect(accuracyLevel(6, 3)).toBe('poor');
  });
});
