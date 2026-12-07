import * as Crypto from 'expo-crypto';

/** UUIDv4, synchronous. Used for Area, Draft and Point identifiers. */
export function createId(): string {
  return Crypto.randomUUID();
}
