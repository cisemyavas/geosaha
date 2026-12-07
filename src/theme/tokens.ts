/** Spacing scale from the project spec: 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
} as const;

export const radius = {
  input: 10,
  card: 14,
  sheet: 20,
  pill: 999,
} as const;

/** Minimum touch target is 48dp; the primary measure button is 72dp. */
export const hitSlop = { top: 8, bottom: 8, left: 8, right: 8 } as const;

export const sizes = {
  touchMin: 48,
  primaryAction: 72,
  iconButton: 44,
} as const;

export const fontFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

/**
 * Type scale. `numeric` variants use tabular figures so measurement digits
 * do not shift width as values change.
 */
export const typography = {
  display: { fontFamily: fontFamily.bold, fontSize: 34, lineHeight: 41 },
  title: { fontFamily: fontFamily.bold, fontSize: 24, lineHeight: 31 },
  heading: { fontFamily: fontFamily.semibold, fontSize: 19, lineHeight: 26 },
  subheading: { fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 23 },
  body: { fontFamily: fontFamily.regular, fontSize: 16, lineHeight: 24 },
  bodyMedium: { fontFamily: fontFamily.medium, fontSize: 16, lineHeight: 24 },
  callout: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 21 },
  caption: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19 },
  label: { fontFamily: fontFamily.semibold, fontSize: 12, lineHeight: 17 },
} as const;

export type TypographyVariant = keyof typeof typography;

export const elevation = {
  card: {
    shadowColor: '#0A1F1A',
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  floating: {
    shadowColor: '#0A1F1A',
    shadowOpacity: 0.14,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
} as const;
