import { Directory } from 'expo-file-system';

import { isPickerCancelled, saveGeoJsonFiles } from '../saveFiles';

jest.mock('expo-file-system', () => ({
  Directory: { pickDirectoryAsync: jest.fn() },
}));

const pick = Directory.pickDirectoryAsync as jest.Mock;

type FakeFile = {
  name: string;
  mimeType: string | null;
  text: string | null;
  deleted: boolean;
};

/** A picked folder holding `existing`; a write to `failingName` fails. */
function fakeFolder(existing: readonly string[] = [], failingName?: string) {
  const created: FakeFile[] = [];
  const folder = {
    list: jest.fn(() => existing.map((name) => ({ name }))),
    createFile: jest.fn((name: string, mimeType: string | null) => {
      const file: FakeFile = { name, mimeType, text: null, deleted: false };
      created.push(file);
      return {
        write: jest.fn(async (text: string) => {
          if (name === failingName) throw new Error('disk full');
          file.text = text;
        }),
        delete: jest.fn(() => {
          file.deleted = true;
        }),
      };
    }),
  };
  pick.mockResolvedValue(folder);
  return { folder, created };
}

function codedError(code: string): Error {
  return Object.assign(new Error('picker closed'), { code });
}

const A = { fileName: '6000_ornek-cadde.geojson', text: '{"a":1}' };
const B = { fileName: '6001_guney-cadde.geojson', text: '{"b":2}' };

describe('saveGeoJsonFiles', () => {
  beforeEach(() => {
    pick.mockReset();
  });

  it('writes every file into the picked folder', async () => {
    const { created } = fakeFolder();

    await expect(saveGeoJsonFiles([A, B])).resolves.toEqual({
      outcome: 'saved',
      count: 2,
    });
    expect(created.map((file) => [file.name, file.text])).toEqual([
      [A.fileName, A.text],
      [B.fileName, B.text],
    ]);
  });

  it('asks for the GeoJSON type, so Android keeps the .geojson name', async () => {
    const { created } = fakeFolder();

    await saveGeoJsonFiles([A]);

    expect(created[0]?.mimeType).toBe('application/geo+json');
  });

  it('numbers a name already in the folder instead of overwriting it', async () => {
    const { created } = fakeFolder([
      '6000_ornek-cadde.geojson',
      '6000_ORNEK-CADDE (1).geojson',
    ]);

    await saveGeoJsonFiles([A]);

    expect(created.map((file) => file.name)).toEqual([
      '6000_ornek-cadde (2).geojson',
    ]);
  });

  it('numbers two files of the same name within one download', async () => {
    const { created } = fakeFolder();

    await saveGeoJsonFiles([A, { ...A, text: '{"again":true}' }]);

    expect(created.map((file) => file.name)).toEqual([
      '6000_ornek-cadde.geojson',
      '6000_ornek-cadde (1).geojson',
    ]);
  });

  it('still writes when the folder cannot be listed', async () => {
    const { folder, created } = fakeFolder();
    folder.list.mockImplementation(() => {
      throw new Error('no listing');
    });

    await expect(saveGeoJsonFiles([A])).resolves.toEqual({
      outcome: 'saved',
      count: 1,
    });
    expect(created.map((file) => file.name)).toEqual([A.fileName]);
  });

  it('writes nothing when the surveyor backs out of the picker', async () => {
    for (const code of ['ERR_PICKER_CANCELLED', 'ERR_FILE_PICKING_CANCELLED']) {
      pick.mockRejectedValueOnce(codedError(code));
      await expect(saveGeoJsonFiles([A])).resolves.toEqual({
        outcome: 'cancelled',
      });
    }
  });

  it('passes any other picker failure on', async () => {
    pick.mockRejectedValueOnce(codedError('ERR_MISSING_VIEW_CONTROLLER'));

    await expect(saveGeoJsonFiles([A])).rejects.toThrow('picker closed');
  });

  it('removes a file whose write failed, keeps the ones before it, and reports it', async () => {
    const { created } = fakeFolder([], B.fileName);

    await expect(saveGeoJsonFiles([A, B])).rejects.toThrow('disk full');
    expect(created.map((file) => [file.name, file.deleted])).toEqual([
      [A.fileName, false],
      [B.fileName, true],
    ]);
    expect(created[0]?.text).toBe(A.text);
  });
});

describe('isPickerCancelled', () => {
  it('knows the code of each platform', () => {
    expect(isPickerCancelled(codedError('ERR_PICKER_CANCELLED'))).toBe(true);
    expect(isPickerCancelled(codedError('ERR_FILE_PICKING_CANCELLED'))).toBe(true);
  });

  it('takes nothing else for a cancel', () => {
    expect(isPickerCancelled(codedError('ERR_UNABLE_TO_CREATE'))).toBe(false);
    expect(isPickerCancelled(new Error('ERR_PICKER_CANCELLED'))).toBe(false);
    expect(isPickerCancelled('ERR_PICKER_CANCELLED')).toBe(false);
    expect(isPickerCancelled(null)).toBe(false);
  });
});
