import { foldTurkish } from '@/lib/text';
import type { Area } from '@/types/domain';

/**
 * The list orders by date or by name. Ordering by size went with the area
 * figure: a list sorted by a number it does not show reads as random.
 */
export type AreaSort = 'recent' | 'name';

/** The name is the only text a record has, so it is all that is searched. */
export function filterAreas(
  areas: readonly Area[],
  query: string,
): Area[] {
  const needle = foldTurkish(query);
  if (needle.length === 0) return [...areas];
  return areas.filter((area) => foldTurkish(area.name).includes(needle));
}

export function sortAreas(areas: readonly Area[], sort: AreaSort): Area[] {
  const sorted = [...areas];

  switch (sort) {
    case 'name':
      // Sorted on the folded key rather than with localeCompare: Hermes ships
      // a trimmed Intl, so a 'tr' collation is not guaranteed to be honoured
      // and raw code points would dump Ç, Ğ, İ, Ö, Ş and Ü after Z. Folding
      // puts "Çamlık" between "Bahçe" and "Dere", where a reader expects it.
      sorted.sort((a, b) => {
        const left = foldTurkish(a.name);
        const right = foldTurkish(b.name);
        if (left !== right) return left < right ? -1 : 1;
        // Names that fold together keep a stable order.
        return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
      });
      break;
    case 'recent':
      sorted.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      break;
  }

  return sorted;
}
