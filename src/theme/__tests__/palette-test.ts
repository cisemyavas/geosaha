import { CONTRAST_MIN, contrastRatio } from '../contrast';
import { colors, type Colors } from '../palette';

/** Backgrounds any text colour may land on. */
const TEXT_SURFACES = ['bg', 'surface', 'surfaceRaised', 'surfaceSunken'] as const;

/** Text colours expected to work on every surface above. */
const NEUTRAL_TEXT = ['text', 'textMuted', 'textFaint'] as const;

/** Each semantic text shade with the tint it also has to work on. */
const SEMANTIC_TEXT: readonly (readonly [keyof Colors, keyof Colors])[] = [
  ['primaryText', 'primarySoft'],
  ['accentText', 'accentSoft'],
  ['successText', 'successSoft'],
  ['warningText', 'warningSoft'],
  ['dangerText', 'dangerSoft'],
];

/** Filled controls carrying a light label. */
const FILLED_CONTROLS: readonly (readonly [keyof Colors, keyof Colors])[] = [
  ['onPrimary', 'primary'],
  ['onPrimary', 'dangerStrong'],
  ['onPrimary', 'successStrong'],
];

/** Shapes and boundaries that convey meaning without being text. */
const NON_TEXT: readonly (readonly [keyof Colors, keyof Colors])[] = [
  ['borderStrong', 'surface'],
  ['primary', 'bg'],
  ['primary', 'surface'],
  ['quadMode', 'surface'],
  ['freeMode', 'surface'],
];

describe('palette contrast', () => {
  // The app is used outdoors in direct sunlight, so these are hard limits,
  // not aspirations. A failure here means a field worker cannot read a value.
  it.each(NEUTRAL_TEXT)('%s clears AA on every surface', (textKey) => {
    const measured = TEXT_SURFACES.map((surfaceKey) => ({
      surfaceKey,
      ratio: Number(contrastRatio(colors[textKey], colors[surfaceKey]).toFixed(2)),
    }));

    // Reporting the whole set names the offending surface on failure.
    expect(measured.filter((entry) => entry.ratio < CONTRAST_MIN.text)).toEqual(
      [],
    );
  });

  it('keeps primary body text at AAA for sunlight', () => {
    expect(contrastRatio(colors.text, colors.surface)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(colors.text, colors.bg)).toBeGreaterThanOrEqual(7);
  });

  it('keeps secondary text at AAA for sunlight', () => {
    expect(
      contrastRatio(colors.textMuted, colors.surface),
    ).toBeGreaterThanOrEqual(7);
  });

  it.each(SEMANTIC_TEXT)(
    '%s clears AA on surface, bg and %s',
    (textKey, tintKey) => {
      for (const backgroundKey of ['surface', 'bg', tintKey] as const) {
        expect(
          contrastRatio(colors[textKey], colors[backgroundKey]),
        ).toBeGreaterThanOrEqual(CONTRAST_MIN.text);
      }
    },
  );

  it('keeps the guide card readable in sunlight', () => {
    // The card holds every instruction, so its text gets the AAA margin.
    expect(
      contrastRatio(colors.text, colors.guideSurface),
    ).toBeGreaterThanOrEqual(7);
    // Its icons and the internet line.
    expect(
      contrastRatio(colors.warningText, colors.guideSurface),
    ).toBeGreaterThanOrEqual(CONTRAST_MIN.text);
  });

  it.each(FILLED_CONTROLS)('%s clears AA on a %s fill', (labelKey, fillKey) => {
    expect(
      contrastRatio(colors[labelKey], colors[fillKey]),
    ).toBeGreaterThanOrEqual(CONTRAST_MIN.text);
  });

  it.each(NON_TEXT)('%s clears the non-text ratio against %s', (fgKey, bgKey) => {
    expect(contrastRatio(colors[fgKey], colors[bgKey])).toBeGreaterThanOrEqual(
      CONTRAST_MIN.nonText,
    );
  });

  it('gives quad and free mode distinct colours', () => {
    // Contrast ratio measures luminance, not hue, so it cannot tell blue from
    // green. Mode is therefore always shown with its label as well as its
    // colour; this only guards against the two becoming the same value.
    expect(colors.quadMode).not.toBe(colors.freeMode);
  });
});

describe('palette structure', () => {
  it('uses the brand hues from the project spec', () => {
    expect(colors.primary).toBe('#0E7C66');
    expect(colors.accent).toBe('#F2A93B');
  });
});

describe('contrastRatio', () => {
  it('returns 21 for black on white', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
  });

  it('returns 1 for a colour against itself', () => {
    expect(contrastRatio('#0E7C66', '#0E7C66')).toBeCloseTo(1, 5);
  });

  it('is order independent', () => {
    expect(contrastRatio('#101A18', '#FFFFFF')).toBeCloseTo(
      contrastRatio('#FFFFFF', '#101A18'),
      9,
    );
  });
});
