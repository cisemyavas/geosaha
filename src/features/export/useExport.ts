import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useState } from 'react';

import { hapticError, hapticSuccess } from '@/features/measure';
import { useToast } from '@/hooks';
import { t } from '@/i18n';
import {
  buildExportPayload,
  type ExportPayload,
  type TrackMap,
} from '@/lib/geojson';
import { loadTrack } from '@/store';
import type { Area } from '@/types/domain';

import { shareGeoJsonFile } from './shareFile';

/**
 * The walked tracks of the free-mode areas, each from its own storage key.
 * A track that cannot be read comes back empty; the payload then says so.
 */
async function loadTracks(areas: readonly Area[]): Promise<TrackMap> {
  const walked = areas.filter(
    (area) => area.mode === 'free' && area.trackPointCount > 0,
  );
  const entries = await Promise.all(
    walked.map(async (area) => [area.id, await loadTrack(area.id)] as const),
  );
  return new Map(entries);
}

export type Export = {
  /** Null while the file is still being built. */
  payload: ExportPayload | null;
  /** A share or copy is in flight; the buttons stay disabled meanwhile. */
  working: boolean;
  /** Last failure, ready to show. Cleared by the next attempt. */
  error: string | null;
  /** Confirmation text for the Toast component, or null. */
  toastMessage: string | null;
  share: () => void;
  copy: () => void;
};

/**
 * Builds one export file for the given areas and hands it to the share sheet
 * or the clipboard.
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
    let cancelled = false;

    // Built off the render path: the payload stamps the current time, and
    // reading the clock while rendering is impure. It also keeps a possibly
    // large JSON build out of the first paint, so the screen appears at once.
    // The walked tracks live outside the areas list and are read first.
    const task = setTimeout(() => {
      void loadTracks(areas).then((tracks) => {
        if (cancelled) return;
        setPayload(buildExportPayload(areas, new Date().toISOString(), tracks));
      });
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(task);
    };
  }, [areas]);

  const share = useCallback(() => {
    if (!payload || working) return;

    setWorking(true);
    setError(null);

    void shareGeoJsonFile(payload.fileName, payload.text, t.export.shareTitle)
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
  }, [payload, working]);

  const copy = useCallback(() => {
    if (!payload || working) return;

    setWorking(true);
    setError(null);

    void Clipboard.setStringAsync(payload.text)
      .then(() => {
        hapticSuccess();
        toast.show(t.export.copied);
      })
      .catch(() => {
        hapticError();
        setError(t.export.copyFailed);
      })
      .finally(() => setWorking(false));
  }, [payload, working, toast]);

  return {
    payload,
    working,
    error,
    toastMessage: toast.message,
    share,
    copy,
  };
}
