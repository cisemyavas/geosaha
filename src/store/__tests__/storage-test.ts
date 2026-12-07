import type { KvStoreMock } from '@/test-support/kvStoreMock';

import { createThrottledStorage } from '../storage';

jest.mock('expo-sqlite/kv-store', () => {
  const {
    createKvStoreMock,
  } = require('@/test-support/kvStoreMock') as typeof import('@/test-support/kvStoreMock');
  return { __esModule: true, default: createKvStoreMock() };
});

const kv = (
  jest.requireMock('expo-sqlite/kv-store') as { default: KvStoreMock }
).default;

describe('createThrottledStorage', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    kv.reset();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('delays a write until the interval elapses', () => {
    const { storage } = createThrottledStorage(2000);

    storage.setItem('k', 'first');
    expect(kv.setItem).not.toHaveBeenCalled();

    jest.advanceTimersByTime(2000);
    expect(kv.setItem).toHaveBeenCalledTimes(1);
    expect(kv.setItem).toHaveBeenCalledWith('k', 'first');
  });

  it('coalesces a burst into one write that carries the newest value', () => {
    const { storage } = createThrottledStorage(2000);

    storage.setItem('k', 'a');
    storage.setItem('k', 'b');
    storage.setItem('k', 'c');
    jest.advanceTimersByTime(2000);

    expect(kv.setItem).toHaveBeenCalledTimes(1);
    expect(kv.setItem).toHaveBeenCalledWith('k', 'c');
  });

  it('writes immediately on flush and cancels the pending timer', () => {
    const { storage, flush } = createThrottledStorage(2000);

    storage.setItem('k', 'urgent');
    flush();

    expect(kv.setItem).toHaveBeenCalledTimes(1);
    expect(kv.setItem).toHaveBeenCalledWith('k', 'urgent');

    jest.advanceTimersByTime(5000);
    expect(kv.setItem).toHaveBeenCalledTimes(1);
  });

  it('does nothing on flush when no write is queued', () => {
    const { flush, hasPending } = createThrottledStorage(2000);

    expect(hasPending()).toBe(false);
    flush();
    expect(kv.setItem).not.toHaveBeenCalled();
  });

  it('starts a fresh interval after a completed write', () => {
    const { storage } = createThrottledStorage(2000);

    storage.setItem('k', 'one');
    jest.advanceTimersByTime(2000);
    storage.setItem('k', 'two');
    jest.advanceTimersByTime(2000);

    expect(kv.setItem).toHaveBeenCalledTimes(2);
    expect(kv.setItem).toHaveBeenLastCalledWith('k', 'two');
  });

  it('drops a queued write when the key is removed', async () => {
    const { storage } = createThrottledStorage(2000);

    storage.setItem('k', 'doomed');
    await storage.removeItem('k');
    jest.advanceTimersByTime(5000);

    expect(kv.setItem).not.toHaveBeenCalled();
    expect(kv.removeItem).toHaveBeenCalledWith('k');
  });
});
