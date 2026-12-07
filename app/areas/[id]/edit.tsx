import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import {
  Button,
  Card,
  Column,
  Screen,
  ScreenHeader,
  Text,
  TextField,
} from '@/components/ui';
import {
  AREA_NAME_MAX_LENGTH,
  areaNameSchema,
  type AreaNameForm,
} from '@/features/areas';
import { hapticSuccess } from '@/features/measure';
import { t } from '@/i18n';
import { useAreasStore } from '@/store';
import { useTheme } from '@/theme';

/**
 * Renames a saved area. The name is the only text a record holds.
 *
 * Geometry is corrected by dragging points on the detail screen instead, so
 * a typo fix can never move a boundary.
 */
export default function RenameAreaScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const areas = useAreasStore((state) => state.areas);
  const renameArea = useAreasStore((state) => state.renameArea);

  const area = useMemo(
    () => areas.find((entry) => entry.id === id) ?? null,
    [areas, id],
  );

  const { control, handleSubmit } = useForm<AreaNameForm>({
    resolver: zodResolver(areaNameSchema),
    mode: 'onTouched',
    defaultValues: { name: area?.name ?? '' },
  });

  const submit = useCallback(
    (values: AreaNameForm) => {
      if (!area) return;
      renameArea(area.id, values.name.trim());
      hapticSuccess();
      router.back();
    },
    [area, renameArea],
  );

  if (!area) {
    return (
      <Screen>
        <ScreenHeader title={t.editInfo.title} onBack={() => router.back()} />
        <Card variant="raised" style={{ marginTop: theme.spacing.lg }}>
          <Column gap="lg" align="flex-start">
            <Text variant="heading">{t.detail.notFoundTitle}</Text>
            <Text variant="body" color="textMuted">
              {t.detail.notFoundBody}
            </Text>
            <Button
              label={t.detail.backToList}
              variant="secondary"
              fullWidth
              onPress={() => router.replace('/areas')}
            />
          </Column>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <ScreenHeader
        title={t.editInfo.title}
        subtitle={area.name}
        onBack={() => router.back()}
      />

      <Column gap="xl" style={{ paddingTop: theme.spacing.sm }}>
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField
              label={t.newMeasurement.nameLabel}
              placeholder={t.newMeasurement.namePlaceholder}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message ?? null}
              maxLength={AREA_NAME_MAX_LENGTH}
              autoCapitalize="sentences"
              returnKeyType="done"
            />
          )}
        />

        <View>
          <Button
            label={t.editInfo.save}
            size="action"
            fullWidth
            onPress={() => void handleSubmit(submit)()}
          />
        </View>
      </Column>
    </Screen>
  );
}
