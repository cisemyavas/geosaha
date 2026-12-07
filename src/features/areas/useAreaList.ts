import { useCallback, useMemo, useState } from 'react';

import { useAreasStore } from '@/store';
import type { Area } from '@/types/domain';

import { filterAreas, sortAreas, type AreaSort } from './query';

export type AreaList = {
  /** Filtered and sorted, ready to render. */
  areas: Area[];
  /** Every saved area, not just the filtered view. */
  totalCount: number;

  query: string;
  setQuery: (query: string) => void;
  sort: AreaSort;
  setSort: (sort: AreaSort) => void;

  /** Non-empty means selection mode is on. */
  selected: ReadonlySet<string>;
  toggleSelected: (id: string) => void;
  selectAllVisible: () => void;
  clearSelection: () => void;
  /** Deletes the selection and leaves selection mode. */
  deleteSelected: () => void;
};

/** List state for the saved-areas screen: search, sort and multi-select. */
export function useAreaList(): AreaList {
  const allAreas = useAreasStore((state) => state.areas);
  const removeAreas = useAreasStore((state) => state.removeAreas);

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<AreaSort>('recent');
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  const areas = useMemo(
    () => sortAreas(filterAreas(allAreas, query), sort),
    [allAreas, query, sort],
  );

  const toggleSelected = useCallback((id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectAllVisible = useCallback(() => {
    setSelected(new Set(areas.map((area) => area.id)));
  }, [areas]);

  const clearSelection = useCallback(() => setSelected(new Set()), []);

  const deleteSelected = useCallback(() => {
    if (selected.size === 0) return;
    removeAreas([...selected]);
    setSelected(new Set());
  }, [selected, removeAreas]);

  return {
    areas,
    totalCount: allAreas.length,
    query,
    setQuery,
    sort,
    setSort,
    selected,
    toggleSelected,
    selectAllVisible,
    clearSelection,
    deleteSelected,
  };
}
