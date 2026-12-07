import {
  formatCoordinate,
  formatCoordinatePlain,
  formatLatitude,
  formatLongitude,
} from '../coordinate';
import {
  formatDateLong,
  formatDateTime,
  formatFileTimestamp,
  formatTime,
  toOffsetIso,
  toTurkeyParts,
} from '../date';
import { areaFileName, collectionFileName, slugify } from '../filename';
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
    expect(formatFileTimestamp('not a date')).toBe('00000000-0000');
  });

  it('builds the compact file stamp', () => {
    expect(formatFileTimestamp(UTC)).toBe('20261203-1214');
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

  it('builds a single-area file name', () => {
    expect(areaFileName('Kuzey Otopark Alanı', '2026-12-03T09:23:00.000Z')).toBe(
      'kuzey-otopark-alani_20261203-1223.geojson',
    );
  });

  it('falls back to a generic slug for an unnameable area', () => {
    expect(areaFileName('???', '2026-12-03T09:23:00.000Z')).toBe(
      'alan_20261203-1223.geojson',
    );
  });

  it('builds a collection file name', () => {
    expect(collectionFileName(5, '2026-12-03T11:00:00.000Z')).toBe(
      'geosaha_5-alan_20261203-1400.geojson',
    );
  });
});
