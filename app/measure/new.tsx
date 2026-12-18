import { router } from 'expo-router';
import { Footprints, Square } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, type TextInputInstance } from 'react-native';

import { ModeCard } from '@/components/measure';
import { Column, Screen, ScreenHeader, Text, TextField } from '@/components/ui';
import {
  AREA_ID_MAX_LENGTH,
  AREA_NAME_MAX_LENGTH,
  findAreaWithId,
  nextAutoName,
} from '@/features/areas';
import { t } from '@/i18n';
import { useAreasStore, useDraftStore } from '@/store';
import { useTheme } from '@/theme';
import type { MeasureMode } from '@/types/domain';

/**
 * Name and ID boxes, then the two modes. Tapping a mode starts measuring at
 * once: there is no "Devam" step. An empty name box means the area is
 * numbered automatically; the ID is required.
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

  const [externalId, setExternalId] = useState('');
  const [idError, setIdError] = useState<string | null>(null);
  const idField = useRef<TextInputInstance>(null);

  // Set once a measurement starts. A second tap before the screen is gone
  // would otherwise start, and throw away, another draft.
  const started = useRef(false);

  const start = useCallback(
    (mode: MeasureMode) => {
      const id = externalId.trim();
      if (id === '') {
        setIdError(t.newMeasurement.idRequired);
        idField.current?.focus();
        return;
      }

      const startDraft = () => {
        if (started.current) return;
        started.current = true;
        createDraft(name.trim() || autoName, id, mode);
        const created = useDraftStore.getState().draft;
        if (!created) return;
        // replace, not push: going "back" from measuring belongs on the map,
        // not on this screen, whose choice is already a draft.
        router.replace({ pathname: '/measure/[id]', params: { id: created.id } });
      };

      // Only one draft exists at a time, so starting a new measurement ends
      // the old one. That is destructive, so it is confirmed.
      const replaceDraft = () => {
        if (!draft) {
          startDraft();
          return;
        }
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
      };

      // The same area may be measured again, so a used ID only warns.
      const sameId = findAreaWithId(areas, id);
      if (sameId) {
        Alert.alert(
          t.newMeasurement.duplicateIdTitle,
          t.newMeasurement.duplicateIdBody(id, sameId.name),
          [
            { text: t.common.cancel, style: 'cancel' },
            { text: t.newMeasurement.duplicateIdConfirm, onPress: replaceDraft },
          ],
        );
        return;
      }

      replaceDraft();
    },
    [areas, autoName, createDraft, draft, externalId, name],
  );

  return (
    <Screen scroll>
      <ScreenHeader
        title={t.newMeasurement.title}
        onBack={() => router.back()}
      />

      <Column gap="xxl" style={{ paddingTop: theme.spacing.sm }}>
        <Column gap="lg">
          <TextField
            label={t.newMeasurement.nameLabel}
            placeholder={autoName}
            hint={t.newMeasurement.nameHint(autoName)}
            value={name}
            onChangeText={setName}
            maxLength={AREA_NAME_MAX_LENGTH}
            autoCapitalize="sentences"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => idField.current?.focus()}
          />

          <TextField
            ref={idField}
            label={t.newMeasurement.idLabel}
            placeholder={t.newMeasurement.idPlaceholder}
            hint={t.newMeasurement.idHint}
            error={idError}
            value={externalId}
            onChangeText={(text) => {
              setExternalId(text);
              setIdError(null);
            }}
            maxLength={AREA_ID_MAX_LENGTH}
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            // IDs are mostly numbers: iOS opens on its number keys, letters a
            // tap away. Android has no such layout and shows its usual one.
            keyboardType="numbers-and-punctuation"
            returnKeyType="done"
          />
        </Column>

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
