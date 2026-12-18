import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Area, Point } from '@/types/domain';

import { STORAGE_KEYS } from './keys';
import {
  backUpOnce,
  migrateAreasFromV1,
  migrateAreasFromV2,
} from './migrations';
import { immediateStorage } from './storage';
import { removeTracks } from './trackStorage';

/**
 * Version 2 holds parts and no stored totals; version 3 adds the surveyor's
 * area ID and version 4 each part's side. See `migrations.ts`.
 */
const AREAS_VERSION = 4;

type AreasState = {
  areas: Area[];
  addArea: (area: Area) => void;
  renameArea: (areaId: string, name: string) => void;
  /** Moves a point without changing its id, and records the captured position. */
  movePoint: (
    areaId: string,
    pointId: string,
    latitude: number,
    longitude: number,
  ) => void;
  /** Removes the areas and their stored tracks. */
  removeAreas: (areaIds: readonly string[]) => void;
};

type PersistedAreas = Pick<AreasState, 'areas'>;

function touch(area: Area): Area {
  return { ...area, updatedAt: new Date().toISOString() };
}

export const useAreasStore = create<AreasState>()(
  persist(
    (set) => ({
      areas: [],

      addArea: (area) => set((state) => ({ areas: [area, ...state.areas] })),

      renameArea: (areaId, name) =>
        set((state) => ({
          areas: state.areas.map((area) =>
            area.id === areaId ? touch({ ...area, name }) : area,
          ),
        })),

      movePoint: (areaId, pointId, latitude, longitude) =>
        set((state) => ({
          areas: state.areas.map((area) => {
            if (area.id !== areaId) return area;
            return touch({
              ...area,
              parts: area.parts.map((part) => ({
                ...part,
                points: part.points.map((point) =>
                  point.id === pointId
                    ? movePointTo(point, latitude, longitude)
                    : point,
                ),
              })),
            });
          }),
        })),

      removeAreas: (areaIds) => {
        set((state) => ({
          areas: state.areas.filter((area) => !areaIds.includes(area.id)),
        }));
        void removeTracks(areaIds);
      },
    }),
    {
      name: STORAGE_KEYS.areas,
      version: AREAS_VERSION,
      storage: createJSONStorage<PersistedAreas>(() => immediateStorage),
      partialize: (state): PersistedAreas => ({ areas: state.areas }),
      migrate: async (persisted, version): Promise<PersistedAreas> => {
        if (version >= AREAS_VERSION) return persisted as PersistedAreas;
        // Versions 2 and 3 only lack fields added since: nothing to back up.
        if (version >= 2) return migrateAreasFromV2(persisted);
        await backUpOnce(STORAGE_KEYS.areasBackupV1, persisted, version);
        return migrateAreasFromV1(persisted);
      },
    },
  ),
);

/**
 * Keeps the first captured position in `original*` so the export can report
 * where the GPS actually put the point before the surveyor corrected it.
 */
export function movePointTo(
  point: Point,
  latitude: number,
  longitude: number,
): Point {
  return {
    ...point,
    latitude,
    longitude,
    originalLatitude: point.edited ? point.originalLatitude : point.latitude,
    originalLongitude: point.edited ? point.originalLongitude : point.longitude,
    edited: true,
  };
}
