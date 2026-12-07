import { offsetByMeters } from '../coordinates';
import { projectPartsToBox, projectToBox, toSvgPath } from '../shape';

const ORIGIN = { latitude: 39.925101, longitude: 32.866012 };

/** Builds a rectangle `widthM` east by `heightM` north of the origin. */
function rectangle(widthM: number, heightM: number) {
  return [
    ORIGIN,
    offsetByMeters(ORIGIN, widthM, 0),
    offsetByMeters(ORIGIN, widthM, heightM),
    offsetByMeters(ORIGIN, 0, heightM),
  ];
}

describe('projectToBox', () => {
  it('returns nothing for fewer than two points', () => {
    expect(projectToBox([], 100)).toEqual([]);
    expect(projectToBox([ORIGIN], 100)).toEqual([]);
  });

  it('fills the box for a square and keeps the padding', () => {
    const box = projectToBox(rectangle(40, 40), 100, 2);

    const xs = box.map((point) => point.x);
    const ys = box.map((point) => point.y);

    expect(Math.min(...xs)).toBeCloseTo(2, 1);
    expect(Math.max(...xs)).toBeCloseTo(98, 1);
    expect(Math.min(...ys)).toBeCloseTo(2, 1);
    expect(Math.max(...ys)).toBeCloseTo(98, 1);
  });

  it('preserves the aspect ratio of a long thin strip', () => {
    const box = projectToBox(rectangle(80, 20), 100, 2);

    const spanX = Math.max(...box.map((p) => p.x)) - Math.min(...box.map((p) => p.x));
    const spanY = Math.max(...box.map((p) => p.y)) - Math.min(...box.map((p) => p.y));

    // 4:1 on the ground must stay 4:1 in the box, not be stretched to fill it.
    expect(spanX / spanY).toBeCloseTo(4, 1);
    expect(spanX).toBeCloseTo(96, 1);
  });

  it('centres the shorter axis', () => {
    const box = projectToBox(rectangle(80, 20), 100, 2);

    const top = Math.min(...box.map((p) => p.y));
    const bottom = Math.max(...box.map((p) => p.y));

    // Equal gap above and below.
    expect(top).toBeCloseTo(100 - bottom, 1);
    expect(top).toBeGreaterThan(2);
  });

  it('flips y so north is up', () => {
    const box = projectToBox(rectangle(40, 40), 100, 2);

    const south = box[0]!;
    const north = box[3]!;

    expect(south.x).toBeCloseTo(north.x, 1);
    // The northern corner must sit higher on screen, i.e. a smaller y.
    expect(north.y).toBeLessThan(south.y);
  });

  it('puts a degenerate shape in the middle rather than dividing by zero', () => {
    const box = projectToBox([ORIGIN, ORIGIN, ORIGIN], 100, 2);

    expect(box).toHaveLength(3);
    for (const point of box) {
      expect(point.x).toBe(50);
      expect(point.y).toBe(50);
    }
  });

  it('centres when the padding leaves no usable room', () => {
    const box = projectToBox(rectangle(40, 40), 10, 6);

    for (const point of box) {
      expect(point.x).toBe(5);
      expect(point.y).toBe(5);
    }
  });
});

describe('projectPartsToBox', () => {
  it('gives each part back its own points, in order', () => {
    const west = rectangle(20, 20);
    const east = rectangle(20, 20).map((point) => offsetByMeters(point, 60, 0));

    const [westBox, eastBox] = projectPartsToBox([west, east], 100, 2);

    expect(westBox).toHaveLength(4);
    expect(eastBox).toHaveLength(4);
    // The eastern part stays to the right of the western one.
    expect(Math.min(...eastBox!.map((p) => p.x))).toBeGreaterThan(
      Math.max(...westBox!.map((p) => p.x)),
    );
  });

  it('draws the parts at one shared scale', () => {
    const small = rectangle(10, 10);
    const large = rectangle(40, 40).map((point) => offsetByMeters(point, 50, 0));

    const [smallBox, largeBox] = projectPartsToBox([small, large], 100, 2);
    const width = (box: readonly { x: number }[]) =>
      Math.max(...box.map((p) => p.x)) - Math.min(...box.map((p) => p.x));

    // 10 m against 40 m on the ground stays 1:4 in the box.
    expect(width(largeBox!) / width(smallBox!)).toBeCloseTo(4, 1);
  });

  it('matches projectToBox for a single part', () => {
    const shape = rectangle(80, 20);
    expect(projectPartsToBox([shape], 100, 2)).toEqual([
      projectToBox(shape, 100, 2),
    ]);
  });

  it('returns an empty list per part when there is nothing to project', () => {
    expect(projectPartsToBox([[ORIGIN], []], 100)).toEqual([[], []]);
  });
});

describe('toSvgPath', () => {
  it('is null below three points', () => {
    expect(toSvgPath([])).toBeNull();
    expect(toSvgPath([{ x: 1, y: 1 }])).toBeNull();
    expect(toSvgPath([{ x: 1, y: 1 }, { x: 2, y: 2 }])).toBeNull();
  });

  it('closes the ring', () => {
    const path = toSvgPath([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ]);

    expect(path).toBe('M 0.00 0.00 L 10.00 0.00 L 10.00 10.00 Z');
  });

  it('rounds to two decimals so the path string stays short', () => {
    const path = toSvgPath([
      { x: 0.123456, y: 0.987654 },
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    ]);

    expect(path).toContain('M 0.12 0.99');
  });
});
