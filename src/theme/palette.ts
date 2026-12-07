/**
 * Raw color values. Screens and components never import this file directly —
 * they read semantic colors from `useTheme()`.
 *
 * There is one palette, a light one. The design review of 2026-12-04 dropped
 * the theme choice: the app is read outdoors, where a light screen wins.
 *
 * The app is used outdoors on a phone in direct sunlight, so every pair that
 * carries text clears WCAG AA (4.5:1) and the main body text clears AAA.
 * `palette-test.ts` measures every pair and fails the build if one regresses.
 *
 * Each brand hue therefore has two roles:
 *  - the hue itself fills shapes and marks state (a non-text role, 3:1)
 *  - a darker `*Text` shade carries label text, on white, on the page
 *    background and on that hue's own soft tint
 *
 * The brand hues are fixed by the project spec and are not changed here.
 */

export const brand = {
  primary: '#0E7C66',
  accent: '#F2A93B',
  quadMode: '#2F6FDE',
  freeMode: '#1E9E5A',
  success: '#1E9E5A',
  warning: '#D99A00',
  danger: '#D64545',
} as const;

export type Colors = {
  /** Fill behind `onPrimary` text; also the active/selected fill. */
  primary: string;
  /** Text and icons that sit on a `primary` fill. */
  onPrimary: string;
  /** Tinted wash for selected rows and badges. */
  primarySoft: string;
  /** Primary as label text, on surface, bg or `primarySoft`. */
  primaryText: string;

  /** Flag and walked-trail colour. A fill, not a text colour. */
  accent: string;
  accentSoft: string;
  accentText: string;

  /** Quad-mode marker fill. */
  quadMode: string;
  quadModeText: string;
  /** Free-mode marker fill. */
  freeMode: string;
  freeModeText: string;

  success: string;
  successSoft: string;
  successText: string;
  /** Darker success, so a white label on a confirming button clears 4.5:1. */
  successStrong: string;
  warning: string;
  warningSoft: string;
  warningText: string;
  /**
   * The guide card's yellow. Stronger than `warningSoft` so it still reads as
   * yellow over satellite imagery; carries `text`, and `warningText` icons.
   */
  guideSurface: string;
  /** Danger as a fill or indicator. */
  danger: string;
  dangerSoft: string;
  dangerText: string;
  /** Darker danger, so a white label on a destructive button clears 4.5:1. */
  dangerStrong: string;

  bg: string;
  surface: string;
  surfaceRaised: string;
  surfaceSunken: string;
  /** Decorative dividers only — deliberately low contrast. */
  border: string;
  /** Control boundaries, such as a secondary button outline. Clears 3:1. */
  borderStrong: string;

  text: string;
  /** Secondary text. Clears 7:1 for sunlight legibility. */
  textMuted: string;
  /** Least prominent text. Still clears 4.5:1 — never used for key values. */
  textFaint: string;
  overlay: string;
};

export const colors: Colors = {
  primary: brand.primary,
  onPrimary: '#FFFFFF',
  primarySoft: '#E2F0EC',
  primaryText: '#0B6E59',

  accent: brand.accent,
  accentSoft: '#FDF0DB',
  accentText: '#8E5809',

  quadMode: brand.quadMode,
  quadModeText: '#2F6FDE',
  freeMode: brand.freeMode,
  freeModeText: '#156F3F',

  success: brand.success,
  successSoft: '#E2F3E9',
  successText: '#156F3F',
  successStrong: '#17814A',
  warning: brand.warning,
  warningSoft: '#FAF0D7',
  warningText: '#855E00',
  guideSurface: '#FFF2C2',
  danger: brand.danger,
  dangerSoft: '#FBE4E4',
  dangerText: '#BC2626',
  dangerStrong: '#C62F2F',

  bg: '#F6F8F7',
  surface: '#FFFFFF',
  surfaceRaised: '#FFFFFF',
  surfaceSunken: '#EDF1F0',
  border: '#DCE3E1',
  borderStrong: '#7D938D',

  text: '#101A18',
  textMuted: '#475552',
  textFaint: '#636F6C',
  overlay: 'rgba(16, 26, 24, 0.45)',
};
