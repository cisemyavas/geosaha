import { colors, type Colors } from './palette';
import { elevation, radius, sizes, spacing, typography } from './tokens';

export type Theme = {
  colors: Colors;
  spacing: typeof spacing;
  radius: typeof radius;
  sizes: typeof sizes;
  typography: typeof typography;
  elevation: typeof elevation;
};

const theme: Theme = {
  colors,
  spacing,
  radius,
  sizes,
  typography,
  elevation,
};

/**
 * The app's single, light theme.
 *
 * Kept as a hook so components read the theme one way everywhere. It no
 * longer follows the phone's dark mode or a stored preference: the theme
 * choice went with the settings screen.
 */
export function useTheme(): Theme {
  return theme;
}
