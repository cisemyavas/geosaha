import {
  formatCoordinate,
  formatCoordinatePlain,
  formatLatitude,
  formatLongitude,
} from '../coordinate';
import {
  formatDateLong,
  formatDateTime,
  formatTime,
  toOffsetIso,
  toTurkeyParts,
} from '../date';
import { areaGeoJsonFileName, slugify, uniqueFileName } from '../filename';
import {
  formatFileSize,
  formatNumber,
  formatNumberCompact,
} from '../number';
import { formatAccuracy, formatDistanceShort } from '../unit';

describe('formatFileSize', () => {
  it('shows bytes below a kilobyte', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(842)).toBe('842 B');
    expect(formatFileSize(999)).toBe('999 B');
  });

  it('switches to kilobytes at a thousand bytes', () => {
    expect(formatFileSize(1000)).toBe('1 KB');
    expect(formatFileSize(12_400)).toBe('12,4 KB');
    expect(formatFileSize(999_999)).toBe('1.000 KB');
  });

  it('switches to megabytes at a million bytes', () => {
    expect(formatFileSize(1_000_000)).toBe('1 MB');
    expect(formatFileSize(3_070_000)).toBe('3,07 MB');
  });

  it('refuses a nonsense size rather than printing one', () => {
    expect(formatFileSize(-1)).toBe('—');
    expect(formatFileSize(Number.NaN)).toBe('—');
  });
});

describe('formatNumber', () => {
  it('groups thousands with a dot and marks decimals with a comma', () => {
    expect(formatNumber(8559.9, 2)).toBe('8.559,90');
    expect(formatNumber(1234567, 0)).toBe('1.234.567');
  });

  it('formats values below a thousand without a group separator', () => {
    expect(formatNumber(371, 1)).toBe('371,0');
  });

  it('keeps the sign on negative values', () => {
    expect(formatNumber(-1234.5, 1)).toBe('-1.234,5');
  });

  it('renders a dash for values that are not finite', () => {
    expect(formatNumber(Number.NaN)).toBe('—');
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe('—');
  });

  it('trims trailing zeros in the compact form', () => {
    expect(formatNumberCompact(8.5)).toBe('8,5');
    expect(formatNumberCompact(8.0)).toBe('8');
    expect(formatNumberCompact(8.567)).toBe('8,57');
  });
});

describe('distances and accuracy', () => {
  it('formats accuracy compactly and handles a missing value', () => {
    expect(formatAccuracy(3.24)).toBe('3,2');
    expect(formatAccuracy(null)).toBe('—');
    expect(formatAccuracy(Number.NaN)).toBe('—');
  });

  it('rounds the live distance readout to whole metres', () => {
    expect(formatDistanceShort(41.6)).toBe('42');
    expect(formatDistanceShort(1234.4)).toBe('1.234');
  });

  it('renders a dash for a non-finite distance', () => {
    expect(formatDistanceShort(Number.NaN)).toBe('—');
  });
});

describe('coordinates', () => {
  it('labels the northern and eastern hemispheres', () => {
    expect(formatLatitude(39.925101)).toBe('39,925101° K');
    expect(formatLongitude(32.866012)).toBe('32,866012° D');
  });

  it('labels the southern and western hemispheres', () => {
    expect(formatLatitude(-12.5)).toContain('° G');
    expect(formatLongitude(-45.25)).toContain('° B');
  });

  it('joins both parts for display', () => {
    expect(formatCoordinate(39.925101, 32.866012)).toBe(
      '39,925101° K · 32,866012° D',
    );
  });

  it('renders a dash for a non-finite coordinate', () => {
    expect(formatLatitude(Number.NaN)).toBe('—');
    expect(formatLongitude(Number.POSITIVE_INFINITY)).toBe('—');
  });

  it('writes a plain decimal pair for the clipboard', () => {
    expect(formatCoordinatePlain(39.925101, 32.866012)).toBe(
      '39.9251010, 32.8660120',
    );
  });
});

describe('dates at the Türkiye offset', () => {
  // 09:14:05 UTC is 12:14:05 in Türkiye.
  const UTC = '2026-12-03T09:14:05.000Z';

  it('reads an ISO UTC stamp as Türkiye wall-clock parts', () => {
    expect(toTurkeyParts(UTC)).toEqual({
      year: 2026,
      month: 11,
      day: 3,
      hours: 12,
      minutes: 14,
      seconds: 5,
    });
  });

  it('writes the export stamp with a +03:00 offset', () => {
    expect(toOffsetIso(UTC)).toBe('2026-12-03T12:14:05+03:00');
  });

  it('shifts the date when the offset crosses midnight', () => {
    expect(toOffsetIso('2026-12-03T22:30:00.000Z')).toBe(
      '2026-12-04T01:30:00+03:00',
    );
  });

  it('formats the time of day', () => {
    expect(formatTime(UTC)).toBe('12:14');
  });

  it('formats a date and time in Turkish', () => {
    expect(formatDateTime(UTC)).toContain('2026');
    expect(formatDateTime(UTC)).toContain('12:14');
  });

  it('formats a long date with the Turkish month name', () => {
    expect(formatDateLong(UTC)).toBe('3 Aralık 2026');
    expect(formatDateLong('not a date')).toBe('—');
  });

  it('reports an unparseable stamp for the other formatters too', () => {
    expect(formatDateTime('not a date')).toBe('—');
  });

  it('reports an unparseable stamp instead of guessing', () => {
    expect(toTurkeyParts('not a date')).toBeNull();
    expect(toOffsetIso('not a date')).toBeNull();
    expect(formatTime('not a date')).toBe('—');
  });
});

describe('file names', () => {
  it('turns Turkish letters into ASCII', () => {
    expect(slugify('Kuzey Otopark Alanı')).toBe('kuzey-otopark-alani');
    expect(slugify('Çiğdem Şişli Iğdır Ümraniye Öz')).toBe(
      'cigdem-sisli-igdir-umraniye-oz',
    );
  });

  it('collapses punctuation and trims separators', () => {
    expect(slugify('  A -- B / C  ')).toBe('a-b-c');
  });

  it('names an area file after its ID and its name, with no time stamp', () => {
    expect(areaGeoJsonFileName('6000', 'Örnek Cadde')).toBe(
      '6000_ornek-cadde.geojson',
    );
    expect(areaGeoJsonFileName('KO-6000', 'Kuzey Otopark Alanı')).toBe(
      'ko-6000_kuzey-otopark-alani.geojson',
    );
  });

  it('falls back to a generic name for an unnameable area', () => {
    expect(areaGeoJsonFileName('6000', '???')).toBe('6000_alan.geojson');
  });

  it('leaves out an ID with nothing a file name can carry', () => {
    expect(areaGeoJsonFileName('***', 'Örnek Cadde')).toBe(
      'ornek-cadde.geojson',
    );
  });

  it('keeps a free name as it is', () => {
    const taken = new Set(['başka.geojson']);
    expect(uniqueFileName('6000_ornek-cadde.geojson', taken)).toBe(
      '6000_ornek-cadde.geojson',
    );
  });

  it('numbers a taken name the way Android numbers a copy', () => {
    const taken = new Set([
      '6000_ornek-cadde.geojson',
      '6000_ornek-cadde (1).geojson',
    ]);
    expect(uniqueFileName('6000_ornek-cadde.geojson', taken)).toBe(
      '6000_ornek-cadde (2).geojson',
    );
  });

  it('treats names that differ only in case as taken', () => {
    const taken = new Set(['ko-6000_alan.geojson']);
    expect(uniqueFileName('KO-6000_alan.geojson', taken)).toBe(
      'KO-6000_alan (1).geojson',
    );
  });

  it('numbers a name without an extension at its end', () => {
    expect(uniqueFileName('notlar', new Set(['notlar']))).toBe('notlar (1)');
  });
});
