import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { projectPartsToBox, toSvgPath } from '@/lib/geo';
import { useTheme } from '@/theme';
import type { AreaPart, MeasureMode } from '@/types/domain';

export type AreaShapeProps = {
  parts: readonly AreaPart[];
  mode: MeasureMode;
  size?: number;
};

/**
 * Thumbnail of the parcel's outline, so a list of a dozen measurements can be
 * told apart at a glance rather than by reading every name.
 *
 * The aspect ratio is kept, which is what makes two different parcels look
 * different. A region draws all its parts at one scale.
 */
export function AreaShape({ parts, mode, size = 56 }: AreaShapeProps) {
  const theme = useTheme();
  const subpaths = projectPartsToBox(
    parts.map((part) => part.points),
    size,
    4,
  )
    .map(toSvgPath)
    .filter((subpath): subpath is string => subpath !== null);
  const path = subpaths.length > 0 ? subpaths.join(' ') : null;
  const stroke = mode === 'quad' ? theme.colors.quadMode : theme.colors.freeMode;

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: theme.radius.input,
        backgroundColor: theme.colors.surfaceSunken,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {path ? (
        <Svg width={size} height={size}>
          <Path
            d={path}
            stroke={stroke}
            strokeWidth={2}
            // Matches the measuring screen's fill opacity, so the thumbnail
            // reads as the same object as the polygon on the map.
            fill={
              mode === 'quad'
                ? 'rgba(47, 111, 222, 0.22)'
                : 'rgba(30, 158, 90, 0.22)'
            }
          />
        </Svg>
      ) : null}
    </View>
  );
}
