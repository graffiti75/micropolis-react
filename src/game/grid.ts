import { N } from './constants';
import { mulberry32, tileNoise } from './rng';
import type { Tile, TileType } from './types';
export type GameMap = Tile[][];
function makeTile(x: number, y: number): Tile {
  return { t: 'grass', lvl: 0, powered: false, watered: false, noise: tileNoise(x, y), origin: null, plantId: null, wasteId: null, civicId: null, value: 0, services: 0 };
}
export function createMap(): GameMap {
  const map: GameMap = [];
  for (let y = 0; y < N; y++) {
    const row: Tile[] = [];
    for (let x = 0; x < N; x++) row.push(makeTile(x, y));
    map.push(row);
  }
  const rnd = mulberry32(1337);
  const lakeCx = N * 0.79, lakeCy = N * 0.21;
  const lakeRx = Math.max(4, N * 0.15), lakeRy = Math.max(3, N * 0.1);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = (x - lakeCx) / lakeRx;
      const dy = (y - lakeCy) / lakeRy;
      if (dx * dx + dy * dy < 1) { map[y][x].t = 'water'; continue; }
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
    case 'road': case 'wire': case 'park': case 'plant': case 'civic':
    case 'R': case 'C': case 'I': return true;
    default: return false;
  }
}
export function conductsWater(tile: Tile): boolean {
  return tile.t === 'pipe' || tile.t === 'pump';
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
      if (t && (t.t === 'pipe' || t.t === 'pump') && t.watered) return true;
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
