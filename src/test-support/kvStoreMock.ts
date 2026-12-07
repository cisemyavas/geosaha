/**
 * In-memory stand-in for `expo-sqlite/kv-store`, which needs native SQLite.
 *
 * Built inside a `jest.mock` factory via `require`, because the factory is
 * hoisted above module imports and cannot close over them.
 */
export type KvStoreMock = {
  getItem: jest.Mock;
  setItem: jest.Mock;
  removeItem: jest.Mock;
  values: Map<string, string>;
  reset: () => void;
};

export function createKvStoreMock(): KvStoreMock {
  const values = new Map<string, string>();

  const mock: KvStoreMock = {
    values,
    getItem: jest.fn(async (key: string) => values.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      values.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      values.delete(key);
    }),
    reset: () => {
      values.clear();
      mock.getItem.mockClear();
      mock.setItem.mockClear();
      mock.removeItem.mockClear();
    },
  };

  return mock;
}
