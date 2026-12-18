/** Measurement mode. `quad` marks exactly 4 corners; `free` walks the boundary. */
export type MeasureMode = 'quad' | 'free';

export type MapType = 'hybrid' | 'satellite' | 'standard';

/**
 * What a point represents on the polygon.
 * `corner` is a quad corner, or in free mode a spot the surveyor stood at.
 * `track` points are the simplified boundary vertices derived from the walk.
 * `pin` only appears in free-mode areas measured before corners were marked
 * by standing still.
 */
export type PointRole = 'corner' | 'start' | 'pin' | 'track';

/**
 * A polygon vertex. `id` is a UUID assigned at capture and never reassigned —
 * dragging a point to correct it keeps the same id, and the id is reused as the
 * Point Feature id in the GeoJSON export.
 */
export type Point = {
  id: string;
  role: PointRole;
  latitude: number;
  longitude: number;
  /** Set only when the point has been dragged; holds the captured GPS position. */
  originalLatitude: number | null;
  originalLongitude: number | null;
  altitudeM: number | null;
  accuracyM: number | null;
  /** Spread of the averaged GPS samples, in metres. */
  spreadM: number | null;
  sampleCount: number;
  edited: boolean;
  /** ISO 8601, UTC. Displayed and exported at +03:00. */
  capturedAt: string;
};

/**
 * One position of the walked trail: a reading that passed the jump check,
 * smoothed by its accuracy. `accuracyM` is the reading's own, unsmoothed.
 * The draft collects them during a walk; saving moves them to the area's own
 * storage key (see `trackStorage`), so the areas list stays small however
 * long the walks were.
 */
export type TrackPoint = {
  latitude: number;
  longitude: number;
  accuracyM: number | null;
  /** ISO 8601, UTC. */
  recordedAt: string;
  /** Increments on each resume, so paused gaps are not drawn as a straight line. */
  segment: number;
};

/**
 * The side the surveyor picks for a part once it is finished: `RL`
 * (Right-Left), `L` (Left) or `R` (Right).
 */
export type Side = 'RL' | 'L' | 'R';

/**
 * One closed shape of a measurement. A record has a single part, or several
 * when quad mode measures a region of separate fields.
 */
export type AreaPart = {
  id: string;
  points: Point[];
  /** Null only for parts saved before the side was asked for. */
  side: Side | null;
};

/**
 * A finished, saved measurement.
 *
 * Only the points are stored. Area, perimeter and walked length are neither
 * stored nor shown: GIS tools compute them from the exported geometry, and a
 * corrected point can never leave a stale total behind.
 */
export type Area = {
  id: string;
  /**
   * The ID the surveyor typed in, such as "6000". Kept apart from `id`, which
   * the app generates for routes and storage keys. Null for areas saved before
   * the ID was asked for.
   */
  externalId: string | null;
  name: string;
  mode: MeasureMode;
  parts: AreaPart[];
  /** Readings stored under the area's track key; 0 when there is no track. */
  trackPointCount: number;
  /** Measuring time with paused spans excluded. */
  activeDurationSec: number;
  /** ISO 8601, UTC. */
  startedAt: string;
  finishedAt: string;
  createdAt: string;
  updatedAt: string;
};

/** Phase of the in-progress measurement. Saving turns the draft into an Area. */
export type DraftPhase = 'ready' | 'measuring' | 'paused' | 'review';

/**
 * The single in-progress measurement. At most one exists at a time, so the app
 * can offer "resume unfinished measurement" after a restart.
 */
export type Draft = {
  id: string;
  /** The surveyor's ID for the area; see `Area.externalId`. */
  externalId: string | null;
  name: string;
  mode: MeasureMode;
  phase: DraftPhase;
  /**
   * Parts already finished in this measurement: each "Alan Ekle" in quad
   * mode moves the points here. Empty for a single area.
   */
  parts: AreaPart[];
  /** Points of the part being measured now. */
  points: Point[];
  /**
   * Side picked for the part being measured now; null until picked. It moves
   * into the part on Alan Ekle and on save, which both wait for it.
   */
  side: Side | null;
  /** Walked trail. Moves to the area's track key on save. */
  track: TrackPoint[];
  /** Current track segment; bumped on resume. */
  segment: number;
  /** Null until Başlat is pressed. ISO 8601, UTC. */
  startedAt: string | null;
  /** Seconds measured in spans that have already ended; excludes pauses. */
  activeDurationSec: number;
  /** When the current measuring span began. Null while paused or not started. */
  lastResumedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

/**
 * What the app remembers between launches besides measurements. There is no
 * settings screen: the map-type button is the only thing that writes here.
 * Measuring rules are fixed in `MEASURE_CONFIG`.
 */
export type Settings = {
  mapType: MapType;
};
