import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { t } from '@/i18n';
import { canSave, type ValidationIssue, type ValidationResult } from '@/lib/geo';
import { saveDraftAsArea } from '@/store';

import { hapticError, hapticSuccess } from './haptics';

export type SaveMeasurement = {
  saving: boolean;
  /** Validates, asks about warnings, then saves and opens the area. */
  save: () => void;
};

/** Turns a validation issue into the sentence the surveyor reads. */
export function describeIssue(issue: ValidationIssue): string {
  if (issue.code === 'lowAccuracyPoints' && typeof issue.count === 'number') {
    return t.measure.lowAccuracyPoints(issue.count);
  }
  return t.validation[issue.code];
}

/**
 * The check before a measured shape is kept, whether by Kaydet or by Alan
 * Ekle. Errors stop it with the reasons; warnings only ask, as the spec's
 * validation table requires. `proceed` runs once that is settled.
 */
export function confirmValid(
  validation: ValidationResult,
  anywayLabel: string,
  proceed: () => void,
): void {
  const { errors, warnings } = validation;

  if (!canSave(validation)) {
    hapticError();
    Alert.alert(t.measure.cannotSave, errors.map(describeIssue).join('\n'), [
      { text: t.common.ok },
    ]);
    return;
  }

  if (warnings.length > 0) {
    Alert.alert(t.measure.warningsTitle, warnings.map(describeIssue).join('\n'), [
      { text: t.common.cancel, style: 'cancel' },
      { text: anywayLabel, onPress: proceed },
    ]);
    return;
  }

  proceed();
}

/**
 * The save path, shared by both modes. Nothing is written until
 * `confirmValid` has passed. A failed write leaves the draft in place and
 * says so, so the surveyor can tap Kaydet again without measuring twice.
 */
export function useSaveMeasurement(
  validation: ValidationResult,
): SaveMeasurement {
  const [saving, setSaving] = useState(false);
  // The disabled button only takes effect after a render; a second tap in the
  // same frame would otherwise save the draft twice.
  const inFlight = useRef(false);

  const persist = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      const area = await saveDraftAsArea();
      if (!area) {
        hapticError();
        return;
      }
      hapticSuccess();
      router.replace({ pathname: '/areas/[id]', params: { id: area.id } });
    } catch {
      hapticError();
      Alert.alert(t.measure.saveFailedTitle, t.measure.saveFailedBody, [
        { text: t.common.ok },
      ]);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }, []);

  const save = useCallback(() => {
    confirmValid(validation, t.measure.saveAnyway, () => void persist());
  }, [validation, persist]);

  return { saving, save };
}
