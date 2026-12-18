import { makeArea, squarePoints } from '@/test-support/fixtures';
import type { Area } from '@/types/domain';

import { filterAreas, sortAreas } from '../query';

function area(name: string, createdAt: string): Area {
  return makeArea({
    id: name,
    name,
    parts: [{ id: `${name}-1`, points: squarePoints(20, `${name}-p`), side: null }],
    createdAt,
  });
}

describe('filterAreas', () => {
  const areas = [
    area('Kuzey Otopark', '2026-12-01T09:00:00.000Z'),
    area('Güney Park', '2026-12-02T09:00:00.000Z'),
  ];

  it('returns everything for an empty query', () => {
    expect(filterAreas(areas, '')).toHaveLength(2);
    expect(filterAreas(areas, '   ')).toHaveLength(2);
  });

  it('matches on the name', () => {
    expect(filterAreas(areas, 'otopark').map((entry) => entry.name)).toEqual([
      'Kuzey Otopark',
    ]);
    expect(filterAreas(areas, 'park')).toHaveLength(2);
  });

  it('ignores Turkish case and accents', () => {
    expect(filterAreas(areas, 'GÜNEY')).toHaveLength(1);
    expect(filterAreas(areas, 'guney')).toHaveLength(1);
  });

  it('returns nothing when nothing matches', () => {
    expect(filterAreas(areas, 'konya')).toEqual([]);
  });

  it('does not mutate the input', () => {
    const copy = [...areas];
    filterAreas(areas, 'park');
    expect(areas).toEqual(copy);
  });
});

describe('sortAreas', () => {
  const areas = [
    area('Çamlık', '2026-12-01T09:00:00.000Z'),
    area('Bahçe', '2026-12-03T09:00:00.000Z'),
    area('Dere', '2026-12-02T09:00:00.000Z'),
  ];

  it('puts the newest first by default order', () => {
    expect(sortAreas(areas, 'recent').map((entry) => entry.name)).toEqual([
      'Bahçe',
      'Dere',
      'Çamlık',
    ]);
  });

  it('places Turkish letters where a reader expects them', () => {
    // Raw code points would put Çamlık after Dere, because Ç is above Z.
    expect(sortAreas(areas, 'name').map((entry) => entry.name)).toEqual([
      'Bahçe',
      'Çamlık',
      'Dere',
    ]);
  });

  it('does not mutate the input', () => {
    const copy = [...areas];
    sortAreas(areas, 'name');
    expect(areas).toEqual(copy);
  });
});
