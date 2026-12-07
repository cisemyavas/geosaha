import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { Search, Share2, Trash2, X } from 'lucide-react-native';
import { useCallback } from 'react';
import { Alert, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AreaCard } from '@/components/area';
import {
  Button,
  Card,
  Column,
  IconButton,
  Row,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Text,
} from '@/components/ui';
import { useAreaList, type AreaSort } from '@/features/areas';
import { t } from '@/i18n';
import { useTheme } from '@/theme';
import type { Area } from '@/types/domain';

const SORT_OPTIONS: readonly { value: AreaSort; label: string }[] = [
  { value: 'recent', label: t.areas.sortRecent },
  { value: 'name', label: t.areas.sortName },
];

export default function AreasScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const list = useAreaList();

  const selecting = list.selected.size > 0;

  const confirmDelete = useCallback(() => {
    const count = list.selected.size;
    if (count === 0) return;

    Alert.alert(
      t.areas.deleteConfirmTitle(count),
      t.areas.deleteConfirmBody,
      [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.common.delete,
          style: 'destructive',
          onPress: list.deleteSelected,
        },
      ],
    );
  }, [list]);

  const openArea = useCallback(
    (area: Area) =>
      router.push({ pathname: '/areas/[id]', params: { id: area.id } }),
    [],
  );

  const exportSelected = useCallback(() => {
    if (list.selected.size === 0) return;
    router.push({
      pathname: '/export',
      params: { ids: [...list.selected].join(',') },
    });
  }, [list.selected]);

  // 'all' rather than every id: the link stays short however many areas the
  // surveyor has, and "all" keeps meaning all if one is saved meanwhile.
  const exportAll = useCallback(
    () => router.push({ pathname: '/export', params: { ids: 'all' } }),
    [],
  );

  const renderItem = useCallback(
    ({ item }: { item: Area }) => (
      <AreaCard
        area={item}
        selecting={selecting}
        selected={list.selected.has(item.id)}
        onPress={() =>
          selecting ? list.toggleSelected(item.id) : openArea(item)
        }
        onLongPress={() => list.toggleSelected(item.id)}
      />
    ),
    [selecting, list, openArea],
  );

  // No measurements at all: a search box over an empty list would be noise.
  if (list.totalCount === 0) {
    return (
      <Screen>
        <ScreenHeader title={t.areas.title} onBack={() => router.back()} />
        <Card variant="raised" style={{ marginTop: theme.spacing.lg }}>
          <Column gap="lg" align="flex-start">
            <Text variant="heading">{t.areas.empty}</Text>
            <Text variant="body" color="textMuted">
              {t.areas.emptyBody}
            </Text>
            <Button
              label={t.areas.emptyAction}
              variant="secondary"
              fullWidth
              onPress={() => router.replace('/')}
            />
          </Column>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <Column gap="lg" style={{ paddingHorizontal: theme.spacing.xl }}>
        <ScreenHeader
          title={t.areas.title}
          subtitle={t.areas.summary(list.totalCount)}
          onBack={() => router.back()}
          right={
            selecting ? undefined : (
              <IconButton
                icon={Share2}
                variant="plain"
                accessibilityLabel={t.export.exportAll}
                onPress={exportAll}
              />
            )
          }
        />

        {selecting ? (
          // Selection mode replaces search and sort: nothing else can be done
          // while a selection is pending, and the destructive action sits well
          // away from the rest.
          <Row gap="md" align="center">
            <IconButton
              icon={X}
              variant="plain"
              accessibilityLabel={t.areas.cancelSelection}
              onPress={list.clearSelection}
            />
            <Text variant="bodyMedium" style={{ flex: 1 }} numberOfLines={1}>
              {t.areas.selectionCount(list.selected.size)}
            </Text>
            <Button
              label={t.areas.selectAll}
              variant="secondary"
              onPress={list.selectAllVisible}
            />
            <IconButton
              icon={Share2}
              variant="plain"
              accessibilityLabel={t.export.exportSelected}
              onPress={exportSelected}
              style={{ backgroundColor: theme.colors.primarySoft }}
            />
            <IconButton
              icon={Trash2}
              variant="plain"
              accessibilityLabel={t.areas.deleteSelected}
              onPress={confirmDelete}
              style={{ backgroundColor: theme.colors.dangerSoft }}
            />
          </Row>
        ) : (
          <Column gap="md">
            <Row
              gap="md"
              align="center"
              style={{
                minHeight: theme.sizes.touchMin,
                borderRadius: theme.radius.input,
                borderWidth: 1.5,
                borderColor: theme.colors.borderStrong,
                backgroundColor: theme.colors.surface,
                paddingHorizontal: theme.spacing.lg,
              }}
            >
              <Search size={18} strokeWidth={2.2} color={theme.colors.textMuted} />
              <TextInput
                accessibilityLabel={t.areas.searchLabel}
                placeholder={t.areas.searchPlaceholder}
                placeholderTextColor={theme.colors.textFaint}
                value={list.query}
                onChangeText={list.setQuery}
                autoCorrect={false}
                returnKeyType="search"
                style={{
                  flex: 1,
                  color: theme.colors.text,
                  paddingVertical: theme.spacing.md,
                  ...theme.typography.body,
                }}
              />
              {list.query.length > 0 ? (
                <IconButton
                  icon={X}
                  variant="plain"
                  accessibilityLabel={t.areas.clearSearch}
                  onPress={() => list.setQuery('')}
                />
              ) : null}
            </Row>

            <SegmentedControl
              options={SORT_OPTIONS}
              value={list.sort}
              onChange={list.setSort}
              accessibilityLabel={t.areas.sortLabel}
            />
          </Column>
        )}
      </Column>

      {list.areas.length === 0 ? (
        <Card variant="raised" style={{ margin: theme.spacing.xl }}>
          <Column gap="lg" align="flex-start">
            <Text variant="heading">{t.areas.noResults}</Text>
            <Text variant="body" color="textMuted">
              {t.areas.noResultsBody}
            </Text>
            <Button
              label={t.areas.clearSearch}
              variant="secondary"
              fullWidth
              onPress={() => list.setQuery('')}
            />
          </Column>
        </Card>
      ) : (
        <View style={{ flex: 1, marginTop: theme.spacing.lg }}>
          <FlashList
            data={list.areas}
            keyExtractor={(area) => area.id}
            renderItem={renderItem}
            ItemSeparatorComponent={() => (
              <View style={{ height: theme.spacing.md }} />
            )}
            contentContainerStyle={{
              paddingHorizontal: theme.spacing.xl,
              paddingBottom: insets.bottom + theme.spacing.huge,
            }}
            keyboardShouldPersistTaps="handled"
            ListFooterComponent={
              selecting ? null : (
                <Text
                  variant="caption"
                  color="textFaint"
                  align="center"
                  style={{ marginTop: theme.spacing.xl }}
                >
                  {t.areas.longPressHint}
                </Text>
              )
            }
          />
        </View>
      )}
    </Screen>
  );
}
