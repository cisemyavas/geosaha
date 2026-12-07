import { type PropsWithChildren, useEffect, useState } from 'react';
import { Animated, Easing, type ViewStyle } from 'react-native';

import { useReduceMotion } from '@/hooks';

export type PulseProps = PropsWithChildren<{
  /** Pulse while true; sits still otherwise. */
  active: boolean;
  style?: ViewStyle;
}>;

/** Scale at the top of the beat. Small enough not to clip neighbours. */
const PEAK_SCALE = 1.035;
const BEAT_MS = 700;

/**
 * Draws attention to a control that has just become available — the spec asks
 * for Alanı Kapat to beat once the surveyor is back at the start.
 *
 * Stops dead when the phone asks for reduced motion, and the state it signals
 * is always also carried by the button becoming enabled and by a vibration.
 */
export function Pulse({ active, style, children }: PulseProps) {
  const reduceMotion = useReduceMotion();
  // State, not a ref: the animated value is read while rendering, and a ref
  // read during render is exactly what the hooks rules forbid.
  const [scale] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!active || reduceMotion) {
      scale.setValue(1);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scale, {
          toValue: PEAK_SCALE,
          duration: BEAT_MS,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 1,
          duration: BEAT_MS,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );

    loop.start();
    return () => {
      loop.stop();
      scale.setValue(1);
    };
  }, [active, reduceMotion, scale]);

  return (
    <Animated.View style={[style, { transform: [{ scale }] }]}>
      {children}
    </Animated.View>
  );
}
