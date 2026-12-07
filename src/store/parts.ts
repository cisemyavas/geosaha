/**
 * A part's id is its area's id and its 1-based position, so the parts of a
 * record keep stable, readable ids without a random source.
 */
export function partId(areaId: string, ordinal: number): string {
  return `${areaId}-${ordinal}`;
}
