import { isFreshReading, MAX_STALE_IN_A_ROW, STALE_FIX_MS } from '../freshness';

const NOW = 1_764_752_045_000;

describe('isFreshReading', () => {
  it('keeps a reading taken just now', () => {
    expect(isFreshReading(NOW - 800, NOW, 0)).toBe(true);
  });

  it('keeps a reading right at the limit', () => {
    expect(isFreshReading(NOW - STALE_FIX_MS, NOW, 0)).toBe(true);
  });

  it('drops a cached position handed over at start-up', () => {
    expect(isFreshReading(NOW - 5 * 60_000, NOW, 0)).toBe(false);
  });

  it('gives in after a run of stale readings, since the clock must be off', () => {
    const old = NOW - 60_000;
    expect(isFreshReading(old, NOW, MAX_STALE_IN_A_ROW - 1)).toBe(false);
    expect(isFreshReading(old, NOW, MAX_STALE_IN_A_ROW)).toBe(true);
  });

  it('keeps a reading stamped ahead of a slow phone clock', () => {
    expect(isFreshReading(NOW + 30_000, NOW, 0)).toBe(true);
  });
});
