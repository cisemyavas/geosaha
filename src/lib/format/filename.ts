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

/**
 * One area's file: its ID, then its name, `6000_ornek-cadde.geojson`. No
 * time stamp, so the same area exported again gets the same name.
 */
export function areaGeoJsonFileName(areaId: string, areaName: string): string {
  const parts = [slugify(areaId), slugify(areaName) || 'alan'].filter(
    (part) => part !== '',
  );
  return `${parts.join('_')}.geojson`;
}

/**
 * `fileName`, or else the first `name (n).ext` not in `taken`, numbered the
 * way Android numbers a copy. `taken` holds lower-cased names, because phone
 * storage does not tell `A.geojson` from `a.geojson`.
 */
export function uniqueFileName(
  fileName: string,
  taken: ReadonlySet<string>,
): string {
  if (!taken.has(fileName.toLowerCase())) return fileName;

  const dot = fileName.lastIndexOf('.');
  const base = dot > 0 ? fileName.slice(0, dot) : fileName;
  const extension = dot > 0 ? fileName.slice(dot) : '';

  for (let copy = 1; ; copy += 1) {
    const candidate = `${base} (${copy})${extension}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}
