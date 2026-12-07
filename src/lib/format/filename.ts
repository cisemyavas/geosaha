import { formatFileTimestamp } from './date';

/** Turkish letters have no ASCII equivalent in `normalize`, so map them. */
const TURKISH_MAP: Record<string, string> = {
  ç: 'c',
  Ç: 'c',
  ğ: 'g',
  Ğ: 'g',
  ı: 'i',
  I: 'i',
  İ: 'i',
  i: 'i',
  ö: 'o',
  Ö: 'o',
  ş: 's',
  Ş: 's',
  ü: 'u',
  Ü: 'u',
};

/** Lowercase ASCII slug: "Kuzey Otopark Alanı" becomes "kuzey-otopark-alani". */
export function slugify(text: string): string {
  const mapped = [...text]
    .map((character) => TURKISH_MAP[character] ?? character)
    .join('');

  return mapped
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/** Single area: `kuzey-otopark-alani_20261203-1223.geojson`. */
export function areaFileName(areaName: string, isoUtc: string): string {
  const slug = slugify(areaName) || 'alan';
  return `${slug}_${formatFileTimestamp(isoUtc)}.geojson`;
}

/** Several areas: `geosaha_5-alan_20261203-1400.geojson`. */
export function collectionFileName(areaCount: number, isoUtc: string): string {
  return `geosaha_${areaCount}-alan_${formatFileTimestamp(isoUtc)}.geojson`;
}
