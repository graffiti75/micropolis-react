import { N, PUMP_CAPACITY } from './constants';
import { adjacentToWater, conductsWater, isZone, wateredNear, type GameMap } from './grid';
export function recomputeWater(map: GameMap, capacityMult = 1, capacityFlat = 0): void {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) map[y][x].watered = false;
  const visited = new Set<number>();
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const tile = map[y][x];
      if (!conductsWater(tile) || visited.has(y * N + x)) continue;
      const queue: Array<[number, number]> = [[x, y]];
      const network: Array<[number, number]> = [];
      const local = new Set<number>([y * N + x]);
      visited.add(y * N + x);
      let sources = 0;
      while (queue.length) {
        const [cx, cy] = queue.pop()!;
        network.push([cx, cy]);
        if (map[cy][cx].t === 'pump' && adjacentToWater(map, cx, cy)) sources++;
        for (const [dx, dy] of DIRS) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
          const key = ny * N + nx;
          if (local.has(key)) continue;
          if (conductsWater(map[ny][nx])) { local.add(key); visited.add(key); queue.push([nx, ny]); }
        }
      }
      if (sources > 0 && network.length <= sources * PUMP_CAPACITY * capacityMult + capacityFlat)
        for (const [cx, cy] of network) map[cy][cx].watered = true;
    }
  }
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++)
      if (isZone(map[y][x].t)) map[y][x].watered = wateredNear(map, x, y);
}
