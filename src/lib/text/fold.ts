/**
 * Case- and accent-insensitive key for comparing Turkish text.
 *
 * Turkish needs its own folding: `toLowerCase()` turns "I" into "i" rather
 * than "ı", so a search for "ığdır" would miss "IĞDIR". Folding the dotted and
 * dotless letters together lets either spelling match either entry, which is
 * what a surveyor typing one-handed in the field actually needs — and what
 * makes a confirmation word accept "SİL" whichever keyboard produced the I.
 *
 * Written by hand rather than with `toLocaleUpperCase('tr')`, because Hermes
 * ships a trimmed Intl and a Turkish casing rule is not guaranteed to be
 * honoured on the device.
 */
export function foldTurkish(value: string): string {
  return value
    .replace(/[İIıi]/g, 'i')
    .replace(/[Şş]/g, 's')
    .replace(/[Ğğ]/g, 'g')
    .replace(/[Üü]/g, 'u')
    .replace(/[Öö]/g, 'o')
    .replace(/[Çç]/g, 'c')
    .toLowerCase()
    .trim();
}
