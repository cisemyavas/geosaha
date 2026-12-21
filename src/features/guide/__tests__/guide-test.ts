import { t } from '@/i18n';
import type { ClosureResult } from '@/lib/geo';

import {
  freeGuide,
  mapGuide,
  quadGuide,
  quadSaveLabel,
  type FreeGuideInput,
  type GuideLocation,
  type QuadGuideInput,
} from '../guide';

const FOUND: GuideLocation = {
  status: 'ready',
  canAskAgain: true,
  waiting: null,
  weak: false,
};

function quad(overrides: Partial<QuadGuideInput> = {}): QuadGuideInput {
  return {
    location: FOUND,
    offline: false,
    phase: 'measuring',
    sampling: false,
    settling: false,
    pending: false,
    event: null,
    editingPoints: false,
    blockingIssue: null,
    sideMissing: false,
    cornerCount: 0,
    reordered: false,
    finishedParts: 0,
    ...overrides,
  };
}

const WALKING: ClosureResult = {
  allowed: false,
  reason: 'notBackAtStart',
  effectiveRadiusM: 5,
};

const BACK_AT_START: ClosureResult = {
  allowed: true,
  reason: null,
  effectiveRadiusM: 5,
};

function free(overrides: Partial<FreeGuideInput> = {}): FreeGuideInput {
  return {
    finishedParts: 0,
    location: FOUND,
    offline: false,
    phase: 'measuring',
    sampling: false,
    settling: false,
    pending: false,
    event: null,
    editingPoints: false,
    blockingIssue: null,
    sideMissing: false,
    closure: WALKING,
    distanceToStartM: 41.6,
    ...overrides,
  };
}

describe('quadGuide steps', () => {
  it('asks for Başlat before measuring', () => {
    expect(quadGuide(quad({ phase: 'ready' })).message?.text).toBe(
      t.guide.quadReady,
    );
  });

  it('sends the surveyor to the first corner', () => {
    expect(quadGuide(quad()).message?.text).toBe(t.guide.quadFirstCorner);
  });

  it('counts the saved corners and names the next one', () => {
    expect(quadGuide(quad({ cornerCount: 1 })).message?.text).toBe(
      '1. köşe kaydedildi. İkinci köşeye gidin.',
    );
    expect(quadGuide(quad({ cornerCount: 3 })).message?.text).toBe(
      '3. köşe kaydedildi. Dördüncü köşeye gidin.',
    );
  });

  it('says a redone corner was removed rather than counting it', () => {
    const guide = quadGuide(quad({ cornerCount: 3, event: 'cornerRemoved' }));
    expect(guide.message?.text).toBe(t.guide.cornerRemoved);
  });

  it('tells the surveyor to hold still while a corner is sampled', () => {
    const guide = quadGuide(quad({ cornerCount: 2, sampling: true }));
    expect(guide.message).toEqual({
      text: t.guide.cornerSampling(10),
      kind: 'busy',
    });
  });

  it('says the fix is still settling once the minimum time is up', () => {
    const guide = quadGuide(
      quad({ cornerCount: 2, sampling: true, settling: true }),
    );
    expect(guide.message).toEqual({ text: t.guide.settling, kind: 'busy' });
  });

  it('offers a redo or Yine de Kaydet for a corner that never settled', () => {
    const guide = quadGuide(quad({ cornerCount: 2, pending: true }));
    expect(guide.message).toEqual({
      text: t.guide.notSettled(20),
      kind: 'problem',
    });
  });

  it('puts the held corner before a weak fix', () => {
    const guide = quadGuide(
      quad({ pending: true, location: { ...FOUND, weak: true } }),
    );
    expect(guide.message?.text).toBe(t.guide.notSettled(20));
  });

  it('puts a failed capture in words, not only in a buzz', () => {
    const guide = quadGuide(quad({ cornerCount: 1, event: 'captureFailed' }));
    expect(guide.message).toEqual({ text: t.guide.captureFailed, kind: 'problem' });
  });

  it('warns about a weak fix before the step', () => {
    const guide = quadGuide(quad({ location: { ...FOUND, weak: true } }));
    expect(guide.message?.text).toBe(t.guide.weakSignal);
  });
});

describe('quadGuide review', () => {
  it('asks for a check, then Kaydet', () => {
    expect(quadGuide(quad({ phase: 'review', cornerCount: 4 })).message?.text).toBe(
      t.guide.quadDone,
    );
  });

  it('reports a corrected corner order', () => {
    const guide = quadGuide(quad({ phase: 'review', reordered: true }));
    expect(guide.message?.text).toBe(t.guide.reordered(t.measure.save));
  });

  it('explains dragging while points are being corrected', () => {
    const guide = quadGuide(
      quad({ phase: 'review', reordered: true, editingPoints: true }),
    );
    expect(guide.message?.text).toBe(t.guide.editing);
  });

  it('says why the measurement cannot be saved', () => {
    const reason = t.validation.cornersTooClose;
    const guide = quadGuide(quad({ phase: 'review', blockingIssue: reason }));
    expect(guide.message).toEqual({
      text: t.guide.cannotSave(reason),
      kind: 'problem',
    });
  });

  it('ignores location once all corners are in', () => {
    const lost: GuideLocation = { ...FOUND, waiting: 'slow', weak: true };
    expect(quadGuide(quad({ phase: 'review', location: lost })).message?.text).toBe(
      t.guide.quadDone,
    );
  });

  it('asks for the side first, since Kaydet and Alan Ekle wait for it', () => {
    const guide = quadGuide(
      quad({ phase: 'review', cornerCount: 4, sideMissing: true }),
    );
    expect(guide.message).toEqual({
      text: '1. alan tamamlandı. Önce bu alanın tarafını seçin: Right-Left, Left ya da Right.',
      kind: 'step',
    });
  });

  it('reports a corrected corner order after the side is picked', () => {
    const waiting = quadGuide(
      quad({ phase: 'review', reordered: true, sideMissing: true }),
    );
    expect(waiting.message?.text).toBe(t.guide.quadSideNeeded(1));

    const picked = quadGuide(quad({ phase: 'review', reordered: true }));
    expect(picked.message?.text).toBe(t.guide.reordered(t.measure.save));
  });

  it('puts dragging and a reason it cannot be saved before the side', () => {
    const reason = t.validation.cornersTooClose;
    expect(
      quadGuide(quad({ phase: 'review', sideMissing: true, blockingIssue: reason }))
        .message?.text,
    ).toBe(t.guide.cannotSave(reason));
    expect(
      quadGuide(quad({ phase: 'review', sideMissing: true, editingPoints: true }))
        .message?.text,
    ).toBe(t.guide.editing);
  });
});

describe('quadGuide region', () => {
  it('offers Alan Ekle and Kaydet once the first area is done', () => {
    expect(quadGuide(quad({ phase: 'review', cornerCount: 4 })).message?.text).toBe(
      '1. alan tamamlandı. Şekli kontrol edin. Bu bölgeye başka alan eklemek için Alan Ekle’ye, bittiyse Kaydet’e basın.',
    );
  });

  it('sends the surveyor to the next area after Alan Ekle', () => {
    expect(quadGuide(quad({ finishedParts: 1 })).message?.text).toBe(
      '1. alan tamamlandı. 2. alanın ilk köşesine gidin, orada durup butona basın.',
    );
  });

  it('counts corners within the area being measured', () => {
    expect(
      quadGuide(quad({ finishedParts: 1, cornerCount: 2 })).message?.text,
    ).toBe(t.guide.quadNextCorner(2));
  });

  it('counts every area on the map, the new one included', () => {
    const guide = quadGuide(
      quad({ phase: 'review', cornerCount: 4, finishedParts: 1 }),
    );
    expect(guide.message?.text).toBe(
      '2 alan haritada gösteriliyor. Tek bölge olarak kaydetmek için Birlikte Kaydet’e, bir alan daha eklemek için Alan Ekle’ye basın.',
    );
  });

  it('asks for the side of every area of the region', () => {
    const guide = quadGuide(
      quad({ phase: 'review', cornerCount: 4, finishedParts: 2, sideMissing: true }),
    );
    expect(guide.message?.text).toBe(
      '3. alan tamamlandı. Önce bu alanın tarafını seçin: Right-Left, Left ya da Right.',
    );
  });

  it('names Birlikte Kaydet when a region area was reordered', () => {
    const guide = quadGuide(
      quad({ phase: 'review', reordered: true, finishedParts: 2 }),
    );
    expect(guide.message?.text).toContain(t.measure.saveTogether);
  });

  it('labels the save button for one area or a region', () => {
    expect(quadSaveLabel(0)).toBe('Kaydet');
    expect(quadSaveLabel(1)).toBe('Birlikte Kaydet');
  });
});

describe('location on the measuring card', () => {
  it('puts a blocked permission first, with the button that fixes it', () => {
    const guide = quadGuide(
      quad({
        location: { ...FOUND, status: 'denied', canAskAgain: false },
        sampling: true,
      }),
    );
    expect(guide.message?.kind).toBe('problem');
    expect(guide.message?.text).toBe(t.map.permissionBody);
    expect(guide.message?.action).toEqual({
      label: t.map.permissionOpenSettings,
      opensSettings: true,
    });
  });

  it('says the phone is still looking for itself', () => {
    const guide = quadGuide(quad({ location: { ...FOUND, waiting: 'searching' } }));
    expect(guide.message).toEqual({ text: t.guide.searching, kind: 'searching' });
  });

  it('gives the reason when the first fix is slow', () => {
    const slow: GuideLocation = { ...FOUND, waiting: 'slow' };
    expect(quadGuide(quad({ location: slow })).message?.text).toBe(
      t.guide.slowOnline,
    );
    expect(quadGuide(quad({ location: slow, offline: true })).message?.text).toBe(
      t.guide.slowOffline,
    );
  });
});

describe('the internet line', () => {
  it('is absent online', () => {
    expect(quadGuide(quad()).footnote).toBeNull();
  });

  it('warns about the map before measuring starts', () => {
    const guide = quadGuide(quad({ phase: 'ready', offline: true }));
    expect(guide.message?.text).toBe(t.guide.quadReady);
    expect(guide.footnote).toBe(t.guide.offlineBefore);
  });

  it('shrinks to a reassurance while measuring', () => {
    expect(quadGuide(quad({ offline: true })).footnote).toBe(
      t.guide.offlineDuring,
    );
  });

  it('is not repeated under a message that already blames the internet', () => {
    const guide = quadGuide(
      quad({ location: { ...FOUND, waiting: 'slow' }, offline: true }),
    );
    expect(guide.footnote).toBeNull();
  });
});

describe('mapGuide', () => {
  it('shows nothing when the fix is in and the internet is up', () => {
    expect(mapGuide(FOUND, false)).toEqual({ message: null, footnote: null });
  });

  it('says the location is being searched for', () => {
    expect(mapGuide({ ...FOUND, waiting: 'searching' }, false).message?.text).toBe(
      t.guide.searching,
    );
  });

  it('makes the internet warning the message when there is nothing else', () => {
    expect(mapGuide(FOUND, true)).toEqual({
      message: { text: t.guide.offlineBefore, kind: 'offline' },
      footnote: null,
    });
  });

  it('leaves a blocked location to the notice at the bottom', () => {
    const denied: GuideLocation = { ...FOUND, status: 'denied' };
    expect(mapGuide(denied, false).message).toBeNull();
  });
});

describe('freeGuide in a region', () => {
  it('sends the surveyor to the next area’s start after Alan Ekle', () => {
    expect(
      freeGuide(free({ phase: 'ready', finishedParts: 1 })).message?.text,
    ).toBe(t.guide.nextPartStart(1));
  });

  it('asks the side of the second area by its number', () => {
    expect(
      freeGuide(free({ phase: 'review', finishedParts: 1, sideMissing: true }))
        .message?.text,
    ).toBe(t.guide.quadSideNeeded(2));
  });

  it('offers Birlikte Kaydet once the second area has its side', () => {
    expect(
      freeGuide(free({ phase: 'review', finishedParts: 1 })).message?.text,
    ).toBe(t.guide.regionDone(2));
  });
});

describe('freeGuide', () => {
  it('asks for Başlat at the start point', () => {
    expect(freeGuide(free({ phase: 'ready' })).message?.text).toBe(
      t.guide.freeReady,
    );
  });

  it('names the start point while it is sampled', () => {
    expect(freeGuide(free({ phase: 'ready', sampling: true })).message?.text).toBe(
      t.guide.startSampling(10),
    );
  });

  it('holds an unsettled start point for a decision', () => {
    expect(freeGuide(free({ phase: 'ready', pending: true })).message).toEqual({
      text: t.guide.notSettled(20),
      kind: 'problem',
    });
  });

  it('explains how corners are marked and the 10 m and 20 m rules', () => {
    const blocked = (reason: ClosureResult['reason']) =>
      freeGuide(free({ closure: { ...WALKING, reason } })).message?.text;

    expect(blocked('tooCloseToStart')).toBe(
      'Sınır boyunca yürüyün. Her köşede telefon titreyene kadar, yaklaşık 3 saniye durun. Başlangıçtan en az 10 m uzaklaşmanız gerekiyor.',
    );
    expect(blocked('notWalkedEnough')).toBe(
      `${t.guide.walkBoundary(3)} En az 20 m yürümeniz gerekiyor.`,
    );
    expect(blocked('notBackAtStart')).toBe(t.guide.walkBack('42'));
  });

  it('falls back to words when the distance to the start is unknown', () => {
    expect(freeGuide(free({ distanceToStartM: null })).message?.text).toBe(
      `${t.guide.walkBoundary(3)} ${t.closure.notBackAtStart}`,
    );
  });

  it('says when the area can be closed', () => {
    expect(freeGuide(free({ closure: BACK_AT_START })).message?.text).toBe(
      t.guide.closeReady,
    );
  });

  it('says a corner was just marked', () => {
    expect(freeGuide(free({ event: 'cornerAdded' })).message).toEqual({
      text: t.guide.cornerAdded,
      kind: 'step',
    });
  });

  it('puts closing before the corner news', () => {
    const guide = freeGuide(free({ event: 'cornerAdded', closure: BACK_AT_START }));
    expect(guide.message?.text).toBe(t.guide.closeReady);
  });

  it('says the time away from the app was not recorded', () => {
    expect(freeGuide(free({ event: 'trackGap' })).message).toEqual({
      text: 'Uygulamadan çıktığınız sürede yol kaydedilmedi. Kaldığınız yere dönüp devam edin.',
      kind: 'problem',
    });
  });

  it('asks to slow down on a weak fix while walking, not to stop', () => {
    const weak: GuideLocation = { ...FOUND, weak: true };
    expect(freeGuide(free({ location: weak })).message).toEqual({
      text: 'Konum zayıf, yavaşlayın.',
      kind: 'problem',
    });
    expect(freeGuide(free({ phase: 'ready', location: weak })).message?.text).toBe(
      t.guide.weakSignal,
    );
  });

  it('puts the time away before a weak fix, and a lost fix before both', () => {
    const weak: GuideLocation = { ...FOUND, weak: true };
    expect(
      freeGuide(free({ event: 'trackGap', location: weak })).message?.text,
    ).toBe(t.guide.trackGap);

    const searching: GuideLocation = { ...FOUND, waiting: 'searching' };
    expect(
      freeGuide(free({ event: 'trackGap', location: searching })).message?.text,
    ).toBe(t.guide.searching);
  });

  it('flags a paused walk', () => {
    expect(freeGuide(free({ phase: 'paused' })).message).toEqual({
      text: t.guide.paused,
      kind: 'problem',
    });
  });

  it('asks for a check once closed', () => {
    expect(freeGuide(free({ phase: 'review' })).message?.text).toBe(
      t.guide.freeDone,
    );
  });

  it('asks for the side before the check', () => {
    expect(freeGuide(free({ phase: 'review', sideMissing: true })).message?.text).toBe(
      'Alan kapatıldı. Önce alanın tarafını seçin: Right-Left, Left ya da Right.',
    );
  });
});

describe('button names in the card', () => {
  // The card sends the surveyor to a button by name, so the two must match
  // word for word; a renamed button would otherwise leave the card lying.
  it.each([
    ['quadReady', t.guide.quadReady, t.measure.start],
    ['freeReady', t.guide.freeReady, t.measure.start],
    ['quadDone save', t.guide.quadDone, t.measure.save],
    ['quadDone add', t.guide.quadDone, t.measure.addPart],
    ['regionDone save', t.guide.regionDone(2), t.measure.saveTogether],
    ['regionDone add', t.guide.regionDone(2), t.measure.addPart],
    ['freeDone save', t.guide.freeDone, t.measure.save],
    ['freeDone add', t.guide.freeDone, t.measure.addPart],
    ['nextPartStart', t.guide.nextPartStart(1), t.measure.start],
    ['reordered', t.guide.reordered(t.measure.save), t.measure.save],
    ['closeReady', t.guide.closeReady, t.measure.closeArea],
    ['paused', t.guide.paused, t.measure.resume],
    ['editing', t.guide.editing, t.measure.editPointsOn],
    ['cannotSave', t.guide.cannotSave('x'), t.measure.editPoints],
    ['notSettled redo', t.guide.notSettled(20), t.measure.retryCapture],
    ['notSettled keep', t.guide.notSettled(20), t.measure.saveAnyway],
  ])('%s names its button', (_key, text, label) => {
    expect(text).toContain(label);
  });

  it('keeps the side buttons in English, as asked', () => {
    expect(t.measure.sides).toEqual({ RL: 'Right-Left', L: 'Left', R: 'Right' });
  });

  it('lists the three side buttons by their labels', () => {
    const { RL, L, R } = t.measure.sides;
    const choices = `${RL}, ${L} ya da ${R}`;
    expect(t.guide.quadSideNeeded(1)).toContain(choices);
    expect(t.guide.freeSideNeeded).toContain(choices);
  });

  it('labels each quad corner button with its ordinal', () => {
    expect([1, 2, 3, 4].map(t.measure.saveCorner)).toEqual([
      'İlk Köşeyi Kaydet',
      'İkinci Köşeyi Kaydet',
      'Üçüncü Köşeyi Kaydet',
      'Dördüncü Köşeyi Kaydet',
    ]);
  });
});
