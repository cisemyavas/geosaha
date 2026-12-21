import { render, screen } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';

import { useAreasStore } from '@/store';
import { makeArea, makePoint, squarePoints } from '@/test-support/fixtures';

import AreaDetailScreen from '../../../../app/areas/[id]';

jest.mock('expo-sqlite/kv-store', () => {
  const {
    createKvStoreMock,
  } = require('@/test-support/kvStoreMock') as typeof import('@/test-support/kvStoreMock');
  return { __esModule: true, default: createKvStoreMock() };
});

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: jest.fn(),
}));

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

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));

// The map needs native code; each layer is stood in for by a line of text,
// so the test can count what the map would draw.
jest.mock('@/components/map', () => {
  const { Text: MockText } = jest.requireActual<typeof import('react-native')>(
    'react-native',
  );
  return {
    MapCanvas: ({ children }: { children: React.ReactNode }) => children,
    MeasurePolygon: () => <MockText>polygon</MockText>,
    PointMarkers: () => null,
    StartFlag: ({ point }: { point: { id: string } }) => (
      <MockText>{`flag ${point.id}`}</MockText>
    ),
    TrackPolyline: () => null,
  };
});

function withStart(prefix: string, east: number) {
  const square = squarePoints(20, prefix).map((point) => ({
    ...point,
    longitude: point.longitude + east,
  }));
  const [first, ...rest] = square;
  if (!first) throw new Error('expected points');
  return [makePoint({ ...first, id: `${prefix}-start`, role: 'start' }), ...rest];
}

it('draws every area of a free-mode region, each with its own start flag', async () => {
  const area = makeArea({
    id: 'free-region',
    mode: 'free',
    parts: [
      { id: 'p1', points: withStart('a', 0), side: 'L' },
      { id: 'p2', points: withStart('b', 0.001), side: 'RL' },
    ],
  });
  useAreasStore.setState({ areas: [area] });
  jest.mocked(useLocalSearchParams).mockReturnValue({ id: area.id });

  await render(<AreaDetailScreen />);

  expect(screen.getAllByText('polygon')).toHaveLength(2);
  expect(screen.getByText('flag a-start')).toBeOnTheScreen();
  expect(screen.getByText('flag b-start')).toBeOnTheScreen();
});
