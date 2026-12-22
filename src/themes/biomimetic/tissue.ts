/** Lays out a sheet of packed cells, oldest in the bottom right corner. It is the same every time. */
export const WIDTH = 1500;
export const HEIGHT = 1100;
const SPACING = 148;
/** Space between neighbors, where the water shows through. */
const GAP = 9;

type Point = [x: number, y: number];

/** A fixed "random" number from 0 to 1. */
const noise = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Keeps the part of a shape that is nearer to 0,0 than to a neighbor. */
function clip(shape: Point[], [nx, ny]: Point): Point[] {
  const far = Math.hypot(nx, ny);
  const beyond = ([x, y]: Point) => (x * nx + y * ny) / far - (far - GAP) / 2;
  return shape.flatMap((a, i) => {
    const b = shape[(i + 1) % shape.length] ?? a;
    const [da, db] = [beyond(a), beyond(b)];
    const kept: Point[] = da <= 0 ? [a] : [];
    if ((da <= 0) !== (db <= 0)) {
      const share = da / (da - db);
      kept.push([a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share]);
    }
    return kept;
  });
}

const middleOf = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** Rounds every corner by curving from the middle of one edge to the middle of the next. */
function soften(shape: Point[]) {
  const write = (p: Point) => p.map((v) => v.toFixed(1)).join(' ');
  const parts = shape.map((p, i) => ({ corner: write(p), middle: write(middleOf(p, shape[(i + 1) % shape.length] ?? p)) }));
  return `M${parts.at(-1)?.middle} ${parts.map((p) => `Q${p.corner} ${p.middle}`).join(' ')}Z`;
}

function layOut() {
  const seeds: Point[] = [];
  for (let row = -1; row * SPACING * 0.87 < HEIGHT + SPACING; row++) {
    for (let col = -1; col * SPACING < WIDTH + SPACING; col++) {
      const n = seeds.length;
      seeds.push([
        (col + (row % 2 ? 0.5 : 0) + (noise(n) - 0.5) * 0.62) * SPACING,
        (row * 0.87 + (noise(n + 500) - 0.5) * 0.62) * SPACING,
      ]);
    }
  }
  return seeds.flatMap(([x, y], n) => {
    // 0 is the corner, 1 is the growing edge.
    const age = Math.max(0, ((WIDTH - x) / WIDTH + ((HEIGHT - y) / HEIGHT) * 0.5) / (0.72 + noise(n + 900) * 0.24));
    if (age > 1) return [];
    let shape: Point[] = [[-SPACING, -SPACING], [SPACING, -SPACING], [SPACING, SPACING], [-SPACING, SPACING]];
    for (const [ox, oy] of seeds) {
      if ((ox !== x || oy !== y) && Math.hypot(ox - x, oy - y) < SPACING * 2.5) shape = clip(shape, [ox - x, oy - y]);
    }
    // Measure from the middle of the cell, so what is inside stays inside.
    const [mx, my] = [0, 1].map((axis) => shape.reduce((sum, p) => sum + (p[axis] ?? 0), 0) / shape.length) as Point;
    shape = shape.map(([px, py]) => [px - mx, py - my]);
    const edges = shape.map((a, i) => middleOf(a, shape[(i + 1) % shape.length] ?? a));
    const room = Math.min(...edges.map(([ex, ey]) => Math.hypot(ex, ey)));
    const turn = noise(n + 40) * 360;
    return [{
      id: n, x: x + mx, y: y + my, age, turn,
      outline: soften(shape),
      lit: noise(n + 77) > 0.82,
      // Cells at the growing edge are still small.
      size: Math.min(1, 0.4 + (1 - age) * 3),
      nucleus: { x: (noise(n + 21) - 0.5) * 16, y: (noise(n + 22) - 0.5) * 16, size: Math.min(1, room / 52) },
      // Each sits partway from the middle to a different edge, lying along it. Narrow sides get none.
      organelles: edges
        .filter(([ex, ey], i) => Math.hypot(ex, ey) > 56 && noise(n * 7 + i) > 0.35)
        .slice(0, 3)
        .map(([ex, ey]) => ({ x: ex * 0.66, y: ey * 0.66, turn: (Math.atan2(ey, ex) * 180) / Math.PI + 90 })),
    }];
  });
}

export const tissue = layOut();
