import { router } from 'expo-router';
import { Footprints, Square } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { ModeCard } from '@/components/measure';
import { Column, Screen, ScreenHeader, Text, TextField } from '@/components/ui';
import { AREA_NAME_MAX_LENGTH, nextAutoName } from '@/features/areas';
import { t } from '@/i18n';
import { useAreasStore, useDraftStore } from '@/store';
import { useTheme } from '@/theme';
import type { MeasureMode } from '@/types/domain';

/**
 * Name box, then the two modes. Tapping a mode starts measuring at once:
 * there is no form to fill in and no "Devam" step, and an empty name box
 * means the area is numbered automatically.
 */
export default function NewMeasurementScreen() {
  const theme = useTheme();
  const draft = useDraftStore((state) => state.draft);
  const createDraft = useDraftStore((state) => state.createDraft);
  const areas = useAreasStore((state) => state.areas);

  const [name, setName] = useState('');
  const autoName = useMemo(
    () => nextAutoName(areas.map((area) => area.name)),
    [areas],
  );

  // Set once a measurement starts. A second tap before the screen is gone
  // would otherwise start, and throw away, another draft.
  const started = useRef(false);

  const start = useCallback(
    (mode: MeasureMode) => {
      const startDraft = () => {
        if (started.current) return;
        started.current = true;
        createDraft(name.trim() || autoName, mode);
        const created = useDraftStore.getState().draft;
        if (!created) return;
        // replace, not push: going "back" from measuring belongs on the map,
        // not on this screen, whose choice is already a draft.
        router.replace({ pathname: '/measure/[id]', params: { id: created.id } });
      };

      // Only one draft exists at a time, so starting a new measurement ends
      // the old one. That is destructive, so it is confirmed.
      if (draft) {
        Alert.alert(
          t.newMeasurement.draftExistsTitle,
          t.newMeasurement.draftExistsBody,
          [
            { text: t.common.cancel, style: 'cancel' },
            {
              text: t.newMeasurement.draftExistsConfirm,
              style: 'destructive',
              onPress: startDraft,
            },
          ],
        );
        return;
      }

      startDraft();
    },
    [autoName, createDraft, draft, name],
  );

  return (
    <Screen scroll>
      <ScreenHeader
        title={t.newMeasurement.title}
        onBack={() => router.back()}
      />

      <Column gap="xxl" style={{ paddingTop: theme.spacing.sm }}>
        <TextField
          label={t.newMeasurement.nameLabel}
          placeholder={autoName}
          hint={t.newMeasurement.nameHint(autoName)}
          value={name}
          onChangeText={setName}
          maxLength={AREA_NAME_MAX_LENGTH}
          autoCapitalize="sentences"
          returnKeyType="done"
        />

        <Column gap="md">
          <Text variant="subheading">{t.newMeasurement.modeSection}</Text>
          <ModeCard
            icon={Square}
            title={t.newMeasurement.quadTitle}
            description={t.newMeasurement.quadDescription}
            accentColor={theme.colors.quadMode}
            accessibilityHint={t.newMeasurement.startHint}
            onPress={() => start('quad')}
          />
          <ModeCard
            icon={Footprints}
            title={t.newMeasurement.freeTitle}
            description={t.newMeasurement.freeDescription}
            accentColor={theme.colors.freeMode}
            accessibilityHint={t.newMeasurement.startHint}
            onPress={() => start('free')}
          />
        </Column>
      </Column>
    </Screen>
  );
}
