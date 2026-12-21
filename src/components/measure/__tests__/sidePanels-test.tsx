import { fireEvent, render, screen } from '@testing-library/react-native';

import type { FreeMeasure, QuadMeasure } from '@/features/measure';
import { t } from '@/i18n';
import type { ValidationResult } from '@/lib/geo';
import { squarePoints } from '@/test-support/fixtures';
import type { Side } from '@/types/domain';

import { FreePanel } from '../FreePanel';
import { QuadPanel } from '../QuadPanel';

jest.mock('expo-sqlite/kv-store', () => {
  const {
    createKvStoreMock,
  } = require('@/test-support/kvStoreMock') as typeof import('@/test-support/kvStoreMock');
  return { __esModule: true, default: createKvStoreMock() };
});

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), back: jest.fn() },
}));

// The icons ship as ES modules Jest does not load; the panels work without them.
jest.mock(
  'lucide-react-native',
  () =>
    new Proxy(
      {},
      { get: (_target, name) => (name === '__esModule' ? true : () => null) },
    ),
);

jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));

jest.mock(
  'react-native-safe-area-context',
  () =>
    (require('react-native-safe-area-context/jest/mock') as { default: unknown })
      .default,
);

const VALID: ValidationResult = { errors: [], warnings: [] };
const CORNERS = squarePoints(20, 'c');

function quadMeasure(): QuadMeasure {
  return {
    corners: CORNERS,
    finishedParts: [],
    validation: VALID,
    progress: null,
    pending: null,
    reordered: false,
    event: null,
    complete: true,
    start: jest.fn(),
    markCorner: jest.fn(async () => undefined),
    acceptPending: jest.fn(),
    undoLastCorner: jest.fn(),
    remeasureLastCorner: jest.fn(),
    movePoint: jest.fn(),
    addPart: jest.fn(),
    cancelAddPart: jest.fn(),
  };
}

function freeMeasure(overrides: Partial<FreeMeasure> = {}): FreeMeasure {
  return {
    points: CORNERS,
    startPoint: CORNERS[0] ?? null,
    validation: VALID,
    progress: null,
    pending: null,
    event: null,
    distanceToStartM: null,
    closure: { allowed: true, reason: null, effectiveRadiusM: 5 },
    straightGapM: null,
    closed: true,
    start: jest.fn(async () => undefined),
    acceptPending: jest.fn(),
    pause: jest.fn(),
    resume: jest.fn(),
    closeArea: jest.fn(),
    closeStraight: jest.fn(),
    movePoint: jest.fn(),
    finishedParts: [],
    addPart: jest.fn(),
    cancelAddPart: jest.fn(),
    ...overrides,
  };
}

const onSideChange = jest.fn();

async function renderQuad(side: Side | null, phase: 'review' | 'measuring' = 'review') {
  await render(
    <QuadPanel
      quad={quadMeasure()}
      phase={phase}
      canCapture
      editingPoints={false}
      onToggleEditPoints={jest.fn()}
      onAddPart={jest.fn()}
      onCancel={jest.fn()}
      side={side}
      onSideChange={onSideChange}
    />,
  );
}

const onAddPart = jest.fn();

async function renderFree(
  side: Side | null,
  phase: 'review' | 'ready' = 'review',
  overrides: Partial<FreeMeasure> = {},
) {
  await render(
    <FreePanel
      free={freeMeasure(overrides)}
      phase={phase}
      canCapture
      editingPoints={false}
      onToggleEditPoints={jest.fn()}
      onAddPart={onAddPart}
      onCancel={jest.fn()}
      side={side}
      onSideChange={onSideChange}
    />,
  );
}

function button(name: string) {
  return screen.getByRole('button', { name });
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('quad review panel', () => {
  it('keeps Kaydet and Alan Ekle shut until a side is picked', async () => {
    await renderQuad(null);

    expect(button(t.measure.save)).toBeDisabled();
    expect(button(t.measure.addPart)).toBeDisabled();
    // Corrections do not depend on the side.
    expect(button(t.measure.editPoints)).toBeEnabled();
    expect(button(t.measure.remeasureLast)).toBeEnabled();
  });

  it('picks nothing for the surveyor', async () => {
    await renderQuad(null);

    for (const label of Object.values(t.measure.sides)) {
      expect(screen.getByRole('radio', { name: label })).not.toBeChecked();
    }
  });

  it.each([
    ['Right-Left', 'RL'],
    ['Left', 'L'],
    ['Right', 'R'],
  ] as const)('stores %s as %s', async (label, side) => {
    await renderQuad(null);

    await fireEvent.press(screen.getByRole('radio', { name: label }));

    expect(onSideChange).toHaveBeenCalledWith(side);
  });

  it('opens Kaydet and Alan Ekle once a side is picked, and shows which', async () => {
    await renderQuad('L');

    expect(button(t.measure.save)).toBeEnabled();
    expect(button(t.measure.addPart)).toBeEnabled();
    expect(screen.getByRole('radio', { name: 'Left' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Right-Left' })).not.toBeChecked();
  });

  it('asks nothing while corners are being marked', async () => {
    await renderQuad(null, 'measuring');

    expect(screen.queryByRole('radio', { name: 'Left' })).not.toBeOnTheScreen();
  });
});

describe('free mode region', () => {
  const FINISHED = [{ id: 'p1', points: CORNERS, side: 'L' as const }];

  it('keeps Alan Ekle shut until a side is picked', async () => {
    await renderFree(null);
    expect(button(t.measure.addPart)).toBeDisabled();
  });

  it('adds the area once a side is picked', async () => {
    await renderFree('R');

    await fireEvent.press(button(t.measure.addPart));

    expect(onAddPart).toHaveBeenCalledTimes(1);
  });

  it('names the save Birlikte Kaydet when the region has more than one area', async () => {
    await renderFree('RL', 'review', { finishedParts: FINISHED });

    expect(button(t.measure.saveTogether)).toBeEnabled();
  });

  it('offers to take the closed area back until Başlat', async () => {
    const cancelAddPart = jest.fn();
    await renderFree(null, 'ready', {
      points: [],
      startPoint: null,
      closed: false,
      finishedParts: FINISHED,
      cancelAddPart,
    });

    expect(button(t.measure.start)).toBeOnTheScreen();
    await fireEvent.press(button(t.measure.cancelAddPart));
    expect(cancelAddPart).toHaveBeenCalledTimes(1);
  });

  it('shows no way back for the first area', async () => {
    await renderFree(null, 'ready', { points: [], startPoint: null, closed: false });

    expect(screen.queryByRole('button', { name: t.measure.cancelAddPart })).not.toBeOnTheScreen();
  });
});

describe('free review panel', () => {
  it('keeps Kaydet shut until a side is picked', async () => {
    await renderFree(null);

    expect(button(t.measure.save)).toBeDisabled();
    expect(button(t.measure.editPoints)).toBeEnabled();
  });

  it('opens Kaydet once a side is picked', async () => {
    await renderFree('RL');

    expect(button(t.measure.save)).toBeEnabled();
    expect(screen.getByRole('radio', { name: 'Right-Left' })).toBeChecked();
  });
});
