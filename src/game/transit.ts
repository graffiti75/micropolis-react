import { N } from './constants';
import type { GameMap } from './grid';

/** Stations linked by a subway network that reaches at least two stations. */
export function connectedStations(map: GameMap): Set<number> {
  const connected = new Set<number>();
  const visited = new Set<number>();
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (map[y][x].under !== 'subway' || visited.has(y * N + x)) continue;
      const stack: Array<[number, number]> = [[x, y]];
      visited.add(y * N + x);
      const stations = new Set<number>();
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        if (map[cy][cx].t === 'station') stations.add(cy * N + cx);
        for (const [dx, dy] of DIRS) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
          if (map[ny][nx].t === 'station') stations.add(ny * N + nx);
          const key = ny * N + nx;
          if (map[ny][nx].under === 'subway' && !visited.has(key)) { visited.add(key); stack.push([nx, ny]); }
        }
      }
      if (stations.size >= 2) for (const k of stations) connected.add(k);
    }
  }
  return connected;
}

/** Connected stations soak up commuters: road congestion drops near them. */
export function applyTransitRelief(map: GameMap): void {
  const conn = connectedStations(map);
  if (!conn.size) return;
  for (const key of conn) {
    const sy = Math.floor(key / N), sx = key % N;
    for (let dy = -5; dy <= 5; dy++)
      for (let dx = -5; dx <= 5; dx++) {
        const x = sx + dx, y = sy + dy;
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        const t = map[y][x];
        if (t.t === 'road') t.traffic *= 0.5;
      }
  }
}
