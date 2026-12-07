import { createContext, useContext, type PropsWithChildren } from 'react';

import { MOCK_LOCATION_ENABLED } from './mockMode';
import { useLiveLocation, type LiveLocation } from './useLiveLocation';

const LocationContext = createContext<LiveLocation | null>(null);

/**
 * Holds the app's one location subscription and shares it with every screen.
 *
 * It starts with the app, so the permission prompt appears over the map on
 * the first launch.
 */
export function LocationProvider({ children }: PropsWithChildren) {
  const value = useLiveLocation({ mock: MOCK_LOCATION_ENABLED });
  return (
    <LocationContext.Provider value={value}>{children}</LocationContext.Provider>
  );
}

export function useLocation(): LiveLocation {
  const value = useContext(LocationContext);
  if (!value) throw new Error('useLocation must be used inside LocationProvider');
  return value;
}
