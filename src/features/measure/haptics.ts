import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Measurement feedback, per the spec: success when a point lands, a warning
 * when accuracy is poor, an error when an action is refused.
 *
 * Android goes through `performAndroidHapticsAsync`, which uses the system
 * haptic constants instead of the raw vibrator, so the feel matches the rest
 * of the phone and no VIBRATE permission is needed. iOS uses the Taptic
 * notification patterns.
 *
 * Every call is fire-and-forget: a device without a vibrator, or an iPhone in
 * Low Power Mode, must never break a measurement.
 */

function safely(run: () => Promise<unknown>): void {
  void run().catch(() => {
    /* Haptics are a nicety; a failure here is not worth surfacing. */
  });
}

export function hapticSuccess(): void {
  if (Platform.OS === 'android') {
    safely(() => Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm));
    return;
  }
  safely(() =>
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  );
}

export function hapticWarning(): void {
  if (Platform.OS === 'android') {
    safely(() =>
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Long_Press),
    );
    return;
  }
  safely(() =>
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  );
}

export function hapticError(): void {
  if (Platform.OS === 'android') {
    safely(() => Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Reject));
    return;
  }
  safely(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
}

/** Light tick for a step that is neither success nor failure, e.g. an undo. */
export function hapticTick(): void {
  if (Platform.OS === 'android') {
    safely(() =>
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Clock_Tick),
    );
    return;
  }
  safely(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}
