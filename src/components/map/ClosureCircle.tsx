import { Circle } from 'react-native-maps';

import type { LatLng } from '@/lib/geo';

export type ClosureCircleProps = {
  center: LatLng;
  radiusM: number;
  /** True once all three closure conditions hold. */
  allowed: boolean;
};

/** Amber while the area cannot be closed, green once it can. */
const WAITING_STROKE = 'rgba(189, 134, 0, 0.9)';
const WAITING_FILL = 'rgba(242, 169, 59, 0.16)';
const READY_STROKE = 'rgba(23, 129, 74, 0.95)';
const READY_FILL = 'rgba(30, 158, 90, 0.26)';

/**
 * The circle the surveyor must walk back into to close the area.
 *
 * It turns green when closing becomes possible, which is paired with a
 * vibration and with the Alanı Kapat button becoming enabled — the colour is
 * never the only signal.
 */
export function ClosureCircle({ center, radiusM, allowed }: ClosureCircleProps) {
  return (
    <Circle
      center={{ latitude: center.latitude, longitude: center.longitude }}
      radius={radiusM}
      strokeWidth={3}
      strokeColor={allowed ? READY_STROKE : WAITING_STROKE}
      fillColor={allowed ? READY_FILL : WAITING_FILL}
    />
  );
}
