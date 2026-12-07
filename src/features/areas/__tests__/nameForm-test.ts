import { areaNameSchema, nextAutoName } from '../nameForm';

describe('nextAutoName', () => {
  it('starts at Alan 1 when nothing is saved', () => {
    expect(nextAutoName([])).toBe('Alan 1');
  });

  it('starts at Alan 1 when no saved name is numbered', () => {
    expect(nextAutoName(['Kuzey Tarla', 'Bahçe'])).toBe('Alan 1');
  });

  it('continues after the highest number, not the count', () => {
    // Alan 1 and 2 were deleted; reusing "Alan 2" would be the count + 1.
    expect(nextAutoName(['Alan 3', 'Kuzey', 'Alan 7'])).toBe('Alan 8');
  });

  it('ignores case and Turkish letters when reading the numbers', () => {
    expect(nextAutoName(['alan 4', 'ALAN 6'])).toBe('Alan 7');
  });

  it('ignores names that only start like the automatic ones', () => {
    expect(nextAutoName(['Alanya 4', 'Alan 2a', 'Alan', 'Yeni Alan 9'])).toBe(
      'Alan 1',
    );
  });
});

describe('areaNameSchema', () => {
  it('still requires a name when renaming', () => {
    expect(areaNameSchema.safeParse({ name: '   ' }).success).toBe(false);
    expect(areaNameSchema.safeParse({ name: ' Tarla ' }).data).toEqual({
      name: 'Tarla',
    });
  });
});
