import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useState } from 'react';

import { hapticError, hapticSuccess } from '@/features/measure';
import { useToast } from '@/hooks';
import { t } from '@/i18n';
import { buildExportPayload, type ExportPayload } from '@/lib/geojson';
import type { Area } from '@/types/domain';

import { saveGeoJsonFiles } from './saveFiles';
import { shareGeoJsonFile } from './shareFile';

export type Export = {
  /** Null while the files are still being built. */
  payload: ExportPayload | null;
  /** A download, share or copy is in flight; the buttons stay disabled meanwhile. */
  working: boolean;
  /** Last failure, ready to show. Cleared by the next attempt. */
  error: string | null;
  /** Confirmation text for the Toast component, or null. */
  toastMessage: string | null;
  /** Asks for a folder and saves every file into it. */
  download: () => void;
  /** Hands the file to the share sheet. Does nothing unless there is exactly one. */
  share: () => void;
  /** Copies the file's text. Does nothing unless there is exactly one. */
  copy: () => void;
};

/**
 * Builds one file per given area, then saves them into a folder, or hands
 * a single one to the share sheet or the clipboard.
 *
 * The areas are passed in rather than read here, so the same hook serves one
 * area, a selection and everything.
 */
export function useExport(areas: readonly Area[]): Export {
  const toast = useToast();

  const [payload, setPayload] = useState<ExportPayload | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Built off the render path: exporting everything can make many files,
    // and keeping that out of the first paint lets the screen appear at once.
    const task = setTimeout(() => setPayload(buildExportPayload(areas)), 0);
    return () => clearTimeout(task);
  }, [areas]);

  const only = payload?.files.length === 1 ? payload.files[0] : undefined;

  const download = useCallback(() => {
    if (!payload || payload.files.length === 0 || working) return;

    setWorking(true);
    setError(null);

    void saveGeoJsonFiles(payload.files)
      .then((result) => {
        if (result.outcome === 'cancelled') return;
        hapticSuccess();
        toast.show(t.export.downloaded(result.count));
      })
      .catch(() => {
        hapticError();
        setError(t.export.downloadFailed);
      })
      .finally(() => setWorking(false));
  }, [payload, working, toast]);

  const share = useCallback(() => {
    if (!only || working) return;

    setWorking(true);
    setError(null);

    void shareGeoJsonFile(only.fileName, only.text, t.export.shareTitle)
      .then((result) => {
        if (result.outcome === 'unavailable') {
          hapticError();
          setError(t.export.shareUnavailable);
          return;
        }
        hapticSuccess();
      })
      .catch(() => {
        hapticError();
        setError(t.export.shareFailed);
      })
      .finally(() => setWorking(false));
  }, [only, working]);

  const copy = useCallback(() => {
    if (!only || working) return;

    setWorking(true);
    setError(null);

    void Clipboard.setStringAsync(only.text)
      .then(() => {
        hapticSuccess();
        toast.show(t.export.copied);
      })
      .catch(() => {
        hapticError();
        setError(t.export.copyFailed);
      })
      .finally(() => setWorking(false));
  }, [only, working, toast]);

  return {
    payload,
    working,
    error,
    toastMessage: toast.message,
    download,
    share,
    copy,
  };
}
