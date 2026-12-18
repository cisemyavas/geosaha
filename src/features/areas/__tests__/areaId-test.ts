import { makeArea } from '@/test-support/fixtures';

import { findAreaWithId } from '../areaId';

describe('findAreaWithId', () => {
  // Newest first, as the store keeps them.
  const AREAS = [
    makeArea({ id: 'a3', name: 'Işıklar Caddesi', externalId: 'IŞIK-3' }),
    makeArea({ id: 'a2', name: 'Güney Otopark', externalId: 'B-12' }),
    makeArea({ id: 'a1', name: 'Kuzey Otopark', externalId: '6000' }),
    makeArea({ id: 'old', name: 'Eski Alan', externalId: null }),
  ];

  it('finds the saved area that already has the ID', () => {
    expect(findAreaWithId(AREAS, '6000')?.name).toBe('Kuzey Otopark');
  });

  it('ignores case, Turkish letters and surrounding spaces', () => {
    expect(findAreaWithId(AREAS, '  b-12 ')?.id).toBe('a2');
    expect(findAreaWithId(AREAS, 'isik-3')?.id).toBe('a3');
  });

  it('finds nothing for an ID that is not in use', () => {
    expect(findAreaWithId(AREAS, '6001')).toBeUndefined();
    // A leading zero makes it a different ID.
    expect(findAreaWithId(AREAS, '06000')).toBeUndefined();
  });

  it('never matches an empty box to an area saved without an ID', () => {
    expect(findAreaWithId(AREAS, '')).toBeUndefined();
    expect(findAreaWithId(AREAS, '   ')).toBeUndefined();
  });

  it('returns the newest area when several share the ID', () => {
    const areas = [
      makeArea({ id: 'second', externalId: '6000' }),
      makeArea({ id: 'first', externalId: '6000' }),
    ];
    expect(findAreaWithId(areas, '6000')?.id).toBe('second');
  });
});
