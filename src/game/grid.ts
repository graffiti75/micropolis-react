import { N } from './constants';
import { mulberry32, tileNoise } from './rng';
import type { Tile, TileType } from './types';
export type GameMap = Tile[][];
function makeTile(x: number, y: number): Tile {
  return { t: 'grass', under: 'none', lvl: 0, powered: false, watered: false, noise: tileNoise(x, y), origin: null, plantId: null, wasteId: null, civicId: null, value: 0, services: 0, height: 0.5, traffic: 0 };
}
export function createMap(seed = 1337): GameMap {
  const map: GameMap = [];
  for (let y = 0; y < N; y++) {
    const row: Tile[] = [];
    for (let x = 0; x < N; x++) row.push(makeTile(x, y));
    map.push(row);
  }
  // Two-octave value-noise heightmap (smooth rolling terrain).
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
  const coarse = makeLattice(seed ^ 0x9e3779b9, Math.max(6, Math.floor(N / 5)));
  const fine = makeLattice(seed ^ 0x85ebca6b, Math.max(3, Math.floor(N / 12)));
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) map[y][x].height = coarse(x, y) * 0.62 + fine(x, y) * 0.38;
  const rnd = mulberry32(seed);
  const lakeCx = N * 0.79, lakeCy = N * 0.21;
  const lakeRx = Math.max(4, N * 0.15), lakeRy = Math.max(3, N * 0.1);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = (x - lakeCx) / lakeRx;
      const dy = (y - lakeCy) / lakeRy;
      if (dx * dx + dy * dy < 1) { map[y][x].t = 'water'; map[y][x].height = 0.10 + map[y][x].height * 0.12; continue; }
      if (rnd() < 0.085) map[y][x].t = 'tree';
    }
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
    case 'road': case 'wire': case 'park': case 'plant': case 'civic': case 'station':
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
  return Math.max(0, Math.min(3, Math.floor(tile.height * 4.2)));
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
      if (t?.t === 'park' || t?.t === 'water') return true;
    }
  return false;
}
export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
