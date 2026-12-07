import { foldTurkish } from '../fold';

describe('foldTurkish', () => {
  it('folds the dotted and dotless i together', () => {
    // "IĞDIR" and "ığdır" must match each other: toLowerCase alone turns I
    // into i, not ı, so one spelling would never find the other.
    expect(foldTurkish('IĞDIR')).toBe(foldTurkish('ığdır'));
    expect(foldTurkish('İstanbul')).toBe(foldTurkish('istanbul'));
  });

  it('folds the other Turkish letters', () => {
    expect(foldTurkish('ŞİŞLİ')).toBe('sisli');
    expect(foldTurkish('Çankaya')).toBe('cankaya');
    expect(foldTurkish('Üsküdar')).toBe('uskudar');
    expect(foldTurkish('Göztepe')).toBe('goztepe');
  });

  it('trims surrounding whitespace', () => {
    expect(foldTurkish('  Ankara  ')).toBe('ankara');
  });

  it('accepts a confirmation word whichever keyboard typed the I', () => {
    // The settings screen asks for "SİL"; an English layout produces "SIL"
    // and a careless hand "sil". All three must mean the same thing.
    expect(foldTurkish('SİL')).toBe('sil');
    expect(foldTurkish('SIL')).toBe('sil');
    expect(foldTurkish('sil')).toBe('sil');
    expect(foldTurkish('sİl')).toBe('sil');
  });

  it('leaves other text alone apart from case', () => {
    expect(foldTurkish('Kuzey Otopark 12')).toBe('kuzey otopark 12');
    expect(foldTurkish('')).toBe('');
  });
});
