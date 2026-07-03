import { N } from './constants';
import { mulberry32, tileNoise } from './rng';
import type { Tile, TileType } from './types';
export type GameMap = Tile[][];
function makeTile(x: number, y: number): Tile {
  return { t: 'grass', under: 'none', lvl: 0, powered: false, watered: false, noise: tileNoise(x, y), origin: null, plantId: null, wasteId: null, civicId: null, landmarkId: null, density: 1, abandoned: false, value: 0, services: 0, height: 0.5, traffic: 0 };
}
export function createMap(seed = 1337): GameMap {
  const map: GameMap = [];
  for (let y = 0; y < N; y++) {
    const row: Tile[] = [];
    for (let x = 0; x < N; x++) row.push(makeTile(x, y));
    map.push(row);
  }
  const makeLattice = (s: number, cell: number) => {
    const rnd = mulberry32(s);
    const gw = Math.ceil(N / cell) + 2;
    const vals = new Array(gw * gw);
    for (let i = 0; i < vals.length; i++) vals[i] = rnd();
    const fade = (t: number) => t * t * (3 - 2 * t);
    return (x: number, y: number) => {
      const fx = x / cell, fy = y / cell;
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const tx = fade(fx - x0), ty = fade(fy - y0);
      const a = vals[y0 * gw + x0], b = vals[y0 * gw + x0 + 1];
      const c = vals[(y0 + 1) * gw + x0], d = vals[(y0 + 1) * gw + x0 + 1];
      return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
    };
  };
  // Rolling base + ridged octave = real mountain ranges.
  const coarse = makeLattice(seed ^ 0x9e3779b9, Math.max(6, Math.floor(N / 5)));
  const fine = makeLattice(seed ^ 0x85ebca6b, Math.max(3, Math.floor(N / 12)));
  const ridgeSrc = makeLattice(seed ^ 0x27d4eb2f, Math.max(8, Math.floor(N / 4)));
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const base = coarse(x, y) * 0.5 + fine(x, y) * 0.22;
      let ridge = 1 - Math.abs(2 * ridgeSrc(x, y) - 1);
      ridge = ridge * ridge * ridge;
      map[y][x].height = Math.min(1, base + ridge * 0.55);
    }
  const rnd = mulberry32(seed);
  // Ocean along one map edge, with a noisy coastline.
  const edge = Math.floor(rnd() * 4);
  const coastN = makeLattice(seed ^ 0x5bd1e995, Math.max(4, Math.floor(N / 6)));
  const edgeDist = (x: number, y: number) => (edge === 0 ? y : edge === 1 ? N - 1 - x : edge === 2 ? N - 1 - y : x);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const d = edgeDist(x, y);
      const w = N * 0.11 * (0.45 + coastN(x, y));
      if (d < w) {
        map[y][x].t = 'water';
        map[y][x].height = 0.03 + (d / Math.max(1, w)) * 0.04; // deep → shallow toward shore
      } else if (d < w + 2.5) {
        map[y][x].height = Math.min(map[y][x].height, 0.18); // beach shelf
      }
    }
  // River: born in the mountains, meanders down to the sea.
  let sx = 0, sy = 0, best = -1;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++)
      if (edgeDist(x, y) > N * 0.55 && map[y][x].height > best) { best = map[y][x].height; sx = x; sy = y; }
  let cx = sx, cy = sy;
  const seen = new Set<number>([cy * N + cx]);
  for (let step = 0; step < N * 4; step++) {
    const bank = map[cy][cx].height;
    map[cy][cx].t = 'water';
    map[cy][cx].height = Math.max(0.05, bank * 0.5); // carve a canyon
    if (rnd() < 0.35) {
      const wx = cx + (rnd() < 0.5 ? 1 : -1), wy = cy + (rnd() < 0.5 ? 1 : -1);
      if (wx >= 0 && wy >= 0 && wx < N && wy < N && map[wy][wx].t !== 'water') {
        map[wy][wx].t = 'water';
        map[wy][wx].height = Math.max(0.05, map[wy][wx].height * 0.5);
      }
    }
    let nx = -1, ny = -1, score = Infinity;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const tx = cx + dx, ty = cy + dy;
      if (tx < 0 || ty < 0 || tx >= N || ty >= N || seen.has(ty * N + tx)) continue;
      const sc = map[ty][tx].height - edgeDist(tx, ty) * 0.004 + rnd() * 0.05;
      if (sc < score) { score = sc; nx = tx; ny = ty; }
    }
    if (nx < 0) break;
    if (map[ny][nx].t === 'water' && edgeDist(nx, ny) < N * 0.2) break; // reached the sea
    seen.add(ny * N + nx);
    cx = nx; cy = ny;
  }
  // Forests thrive at mid elevations, thin out on rock, absent on snow.
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const t = map[y][x];
      if (t.t !== 'grass') continue;
      const h = t.height;
      const p = h < 0.22 ? 0.02 : h < 0.58 ? 0.11 : h < 0.75 ? 0.15 : 0;
      if (rnd() < p) t.t = 'tree';
    }
  return map;
}
export function inBounds(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < N && y < N;
}
export function tileAt(map: GameMap, x: number, y: number): Tile | null {
  return inBounds(x, y) ? map[y][x] : null;
}
export function isZone(t: TileType): t is 'R' | 'C' | 'I' {
  return t === 'R' || t === 'C' || t === 'I';
}
export function conductsPower(tile: Tile): boolean {
  switch (tile.t) {
    case 'road': case 'wire': case 'park': case 'plant': case 'civic': case 'station': case 'landmark':
    case 'R': case 'C': case 'I': return true;
    default: return false;
  }
}
export function conductsWater(tile: Tile): boolean {
  return tile.under === 'pipe' || tile.t === 'pump';
}
/** Quantized terrain level 0..3 used for relief rendering + picking. */
export function elevLevel(tile: Tile): number {
  if (tile.t === 'water') return 0;
  return Math.max(0, Math.min(49, Math.floor(tile.height * 50)));
}
export function adjacentToWater(map: GameMap, x: number, y: number): boolean {
  return (
    tileAt(map, x + 1, y)?.t === 'water' ||
    tileAt(map, x - 1, y)?.t === 'water' ||
    tileAt(map, x, y + 1)?.t === 'water' ||
    tileAt(map, x, y - 1)?.t === 'water'
  );
}
export function roadNear(map: GameMap, x: number, y: number): boolean {
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++)
      if (tileAt(map, x + dx, y + dy)?.t === 'road') return true;
  return false;
}
export function wateredNear(map: GameMap, x: number, y: number): boolean {
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
      const t = tileAt(map, x + dx, y + dy);
      if (t && (t.under === 'pipe' || t.t === 'pump') && t.watered) return true;
    }
  return false;
}
export function amenityNear(map: GameMap, x: number, y: number): boolean {
  for (let dy = -3; dy <= 3; dy++)
    for (let dx = -3; dx <= 3; dx++) {
      const t = tileAt(map, x + dx, y + dy);
      if (t?.t === 'park' || t?.t === 'water' || t?.t === 'landmark') return true;
    }
  return false;
}
export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
