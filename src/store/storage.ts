import Storage from 'expo-sqlite/kv-store';
import type { StateStorage } from 'zustand/middleware';

/**
 * Writes straight through on every change. Used by the settings and areas
 * stores, which change rarely.
 */
export const immediateStorage: StateStorage = {
  getItem: (name) => Storage.getItem(name),
  setItem: (name, value) => Storage.setItem(name, value),
  removeItem: (name) => Storage.removeItem(name),
};

export type ThrottledStorage = {
  storage: StateStorage;
  /** Writes any queued value now and cancels the pending timer. */
  flush: () => void;
  /** True while a write is queued. Exposed for tests. */
  hasPending: () => boolean;
};

/**
 * Coalesces writes so a burst of changes costs one write per interval.
 *
 * The draft store records a track point about once a second during a free-mode
 * walk, and `persist` serializes the whole draft on every change — so writing
 * straight through would rewrite a growing JSON payload every second. Actions
 * that must survive an immediate crash (adding a corner or pin, correcting a
 * point, changing phase) call `flush()` right after their state update.
 */
export function createThrottledStorage(intervalMs: number): ThrottledStorage {
  let queued: { name: string; value: string } | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const writeQueued = () => {
    timer = null;
    if (!queued) return;
    const { name, value } = queued;
    queued = null;
    Storage.setItem(name, value);
  };

  return {
    storage: {
      getItem: (name) => Storage.getItem(name),
      setItem: (name, value) => {
        queued = { name, value };
        if (timer === null) {
          timer = setTimeout(writeQueued, intervalMs);
        }
      },
      removeItem: (name) => {
        queued = null;
        if (timer !== null) {
          clearTimeout(timer);
          timer = null;
        }
        return Storage.removeItem(name);
      },
    },
    flush: () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      writeQueued();
    },
    hasPending: () => queued !== null,
  };
}

/** Track points are batched at most once per this interval. */
export const TRACK_WRITE_INTERVAL_MS = 2000;
