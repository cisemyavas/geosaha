import { useNetInfo } from '@react-native-community/netinfo';

/**
 * True only when the phone is known to have no internet. Both fields are null
 * until the first check finishes; that counts as online, so a card never warns
 * about a connection that is merely still being looked at.
 *
 * Measuring never needs the internet. This only explains why the map imagery
 * may be missing and why the first fix can be slow.
 */
export function useOffline(): boolean {
  const { isConnected, isInternetReachable } = useNetInfo();
  return isConnected === false || isInternetReachable === false;
}
