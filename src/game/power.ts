import { N } from './constants';
import { conductsPower, type GameMap } from './grid';
import { PLANTS } from './plants';

export function recomputePower(map: GameMap, capacityMult = 1, capacityFlat = 0): void {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) map[y][x].powered = false;
  const visited = new Set<number>();
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const tile = map[y][x];
      if (tile.t !== 'plant' || visited.has(y * N + x)) continue;
      const queue: Array<[number, number]> = [[x, y]];
      const network: Array<[number, number]> = [];
      const local = new Set<number>([y * N + x]);
      visited.add(y * N + x);
      let capacity = 0;
      while (queue.length) {
        const [cx, cy] = queue.pop()!;
        network.push([cx, cy]);
        const cur = map[cy][cx];
        if (cur.t === 'plant' && cur.origin?.ox === cx && cur.origin?.oy === cy)
          capacity += PLANTS[cur.plantId ?? 'coal'].capacity;
        for (const [dx, dy] of DIRS) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
          const key = ny * N + nx;
          if (local.has(key)) continue;
          if (conductsPower(map[ny][nx])) { local.add(key); visited.add(key); queue.push([nx, ny]); }
        }
      }
      if (network.length <= capacity * capacityMult + capacityFlat)
        for (const [cx, cy] of network) map[cy][cx].powered = true;
    }
  }
}
