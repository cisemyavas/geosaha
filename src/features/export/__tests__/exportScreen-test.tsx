import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { Directory } from 'expo-file-system';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';

import { t } from '@/i18n';
import { useAreasStore } from '@/store';
import { makeArea, squarePoints } from '@/test-support/fixtures';
import type { Area } from '@/types/domain';

import ExportScreen from '../../../../app/export';

jest.mock('expo-sqlite/kv-store', () => {
  const {
    createKvStoreMock,
  } = require('@/test-support/kvStoreMock') as typeof import('@/test-support/kvStoreMock');
  return { __esModule: true, default: createKvStoreMock() };
});

jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
  useLocalSearchParams: jest.fn(),
}));

// The icons ship as ES modules Jest does not load; the screen works without them.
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

jest.mock('expo-file-system', () => ({
  Directory: { pickDirectoryAsync: jest.fn() },
  File: jest.fn().mockImplementation((_directory: unknown, name: string) => ({
    uri: `file:///cache/${name}`,
    create: jest.fn(),
    write: jest.fn(async () => undefined),
  })),
  Paths: { cache: 'cache' },
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(async () => true),
}));

const params = useLocalSearchParams as jest.Mock;
const pick = Directory.pickDirectoryAsync as jest.Mock;

/** An area measured with this version: it has an ID and a side. */
function newArea(id: string, externalId: string, name: string): Area {
  return makeArea({
    id,
    externalId,
    name,
    parts: [{ id: `${id}-1`, points: squarePoints(10, id), side: 'L' }],
  });
}

const NEW = newArea('a1', '6000', 'Örnek Cadde');
const OTHER = newArea('a2', '6001', 'Güney Cadde');
/** Saved before the app asked for an ID and a side. */
const OLD = makeArea({ id: 'old', name: 'Eski Alan' });

async function open(areas: Area[], ids: string) {
  useAreasStore.setState({ areas });
  params.mockReturnValue({ ids });
  await render(<ExportScreen />);
}

function button(name: string) {
  return screen.getByRole('button', { name });
}

/** Picks an empty folder and records the names written into it. */
function pickFolder(): string[] {
  const names: string[] = [];
  pick.mockResolvedValue({
    list: () => [],
    createFile: (name: string) => {
      names.push(name);
      return { write: async () => undefined, delete: () => undefined };
    },
  });
  return names;
}

describe('export screen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAreasStore.setState({ areas: [] });
  });

  it('shows the file of one area, with copy, download and share', async () => {
    await open([NEW], 'a1');

    expect(await screen.findByText('6000_ornek-cadde.geojson')).toBeOnTheScreen();
    expect(screen.getByText(/"areaId": 6000,/)).toBeOnTheScreen();
    for (const label of [t.export.copy, t.export.download, t.export.share]) {
      expect(button(label)).toBeEnabled();
    }
    expect(screen.queryByText(t.export.skippedTitle(1))).toBeNull();
  });

  it('downloads the file into the folder the surveyor picks', async () => {
    const names = pickFolder();
    await open([NEW], 'a1');
    await screen.findByText('6000_ornek-cadde.geojson');

    await fireEvent.press(button(t.export.download));

    expect(await screen.findByText(t.export.downloaded(1))).toBeOnTheScreen();
    expect(names).toEqual(['6000_ornek-cadde.geojson']);
  });

  it('says nothing when the folder picker is closed', async () => {
    pick.mockRejectedValue(
      Object.assign(new Error('closed'), { code: 'ERR_PICKER_CANCELLED' }),
    );
    await open([NEW], 'a1');
    await screen.findByText('6000_ornek-cadde.geojson');

    await fireEvent.press(button(t.export.download));

    await waitFor(() => expect(button(t.export.download)).toBeEnabled());
    expect(pick).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(t.export.downloadFailed)).toBeNull();
    expect(screen.queryByText(t.export.downloaded(1))).toBeNull();
  });

  it('says so when the download fails', async () => {
    pick.mockRejectedValue(new Error('no activity'));
    await open([NEW], 'a1');
    await screen.findByText('6000_ornek-cadde.geojson');

    await fireEvent.press(button(t.export.download));

    expect(await screen.findByText(t.export.downloadFailed)).toBeOnTheScreen();
  });

  it('shares and copies the one file', async () => {
    await open([NEW], 'a1');
    await screen.findByText('6000_ornek-cadde.geojson');

    await fireEvent.press(button(t.export.share));
    await waitFor(() =>
      expect(Sharing.shareAsync).toHaveBeenCalledWith(
        'file:///cache/6000_ornek-cadde.geojson',
        expect.anything(),
      ),
    );

    await waitFor(() => expect(button(t.export.copy)).toBeEnabled());
    await fireEvent.press(button(t.export.copy));
    await waitFor(() =>
      expect(Clipboard.setStringAsync).toHaveBeenCalledWith(
        expect.stringContaining('"areaId": 6000,'),
      ),
    );
  });

  it('downloads several areas as a file each, and offers no share or copy', async () => {
    const names = pickFolder();
    await open([NEW, OTHER], 'a1,a2');

    expect(await screen.findByText('6000_ornek-cadde.geojson')).toBeOnTheScreen();
    expect(screen.getByText('6001_guney-cadde.geojson')).toBeOnTheScreen();
    expect(screen.getByText(t.export.singleOnly)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: t.export.share })).toBeNull();
    expect(screen.queryByRole('button', { name: t.export.copy })).toBeNull();

    await fireEvent.press(button(t.export.downloadMany(2)));

    expect(await screen.findByText(t.export.downloaded(2))).toBeOnTheScreen();
    expect(names).toEqual([
      '6000_ornek-cadde.geojson',
      '6001_guney-cadde.geojson',
    ]);
  });

  it('names an old area it cannot write, says why, and offers nothing to send', async () => {
    await open([OLD], 'old');

    expect(await screen.findByText(t.export.skippedTitle(1))).toBeOnTheScreen();
    expect(
      screen.getByText(
        `Eski Alan: ${t.export.skippedReason.noAreaId}, ${t.export.skippedReason.noSide}`,
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: t.export.download })).toBeNull();
    expect(screen.queryByRole('button', { name: t.export.share })).toBeNull();
  });

  it('writes the new area of a mixed selection and lists the old one', async () => {
    await open([NEW, OLD], 'a1,old');

    expect(await screen.findByText(t.export.skippedTitle(1))).toBeOnTheScreen();
    expect(screen.getByText('6000_ornek-cadde.geojson')).toBeOnTheScreen();
    // One file is left, so it can be shared like any single file.
    expect(button(t.export.share)).toBeEnabled();
  });
});
