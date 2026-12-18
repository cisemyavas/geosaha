import { SegmentedControl, type SegmentedOption } from '@/components/ui';
import { t } from '@/i18n';
import { useTheme } from '@/theme';
import type { Side } from '@/types/domain';

const SIDE_OPTIONS: readonly SegmentedOption<Side>[] = [
  { value: 'RL', label: t.measure.sides.RL },
  { value: 'L', label: t.measure.sides.L },
  { value: 'R', label: t.measure.sides.R },
];

export type SidePickerProps = {
  /** Null until the surveyor picks one: nothing is chosen for them. */
  value: Side | null;
  onChange: (side: Side) => void;
};

/**
 * The side of the area just finished, asked for every area of a region.
 * Kaydet and Alan Ekle wait for it, and the guide card says so.
 */
export function SidePicker({ value, onChange }: SidePickerProps) {
  const theme = useTheme();

  return (
    <SegmentedControl
      options={SIDE_OPTIONS}
      value={value}
      onChange={onChange}
      accessibilityLabel={t.measure.sideLabel}
      // Floats over the map like the buttons under it.
      style={theme.elevation.floating}
    />
  );
}
