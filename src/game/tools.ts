import { COST, N } from './constants';
import { adjacentToWater, tileAt, type GameMap } from './grid';
import type { ToolId } from './types';
export type PlaceOutcome = { ok: true; cost: number; changedMap: boolean } | { ok: false; reason?: string };
const NOOP: PlaceOutcome = { ok: true, cost: 0, changedMap: false };

// A power plant occupies a 2x2 footprint.
function placePlant(map: GameMap, cost: number, gx: number, gy: number): PlaceOutcome {
  if (gx >= N - 1 || gy >= N - 1) return { ok: false, reason: 'No room here' };
  for (let dy = 0; dy < 2; dy++)
    for (let dx = 0; dx < 2; dx++) {
      const t = tileAt(map, gx + dx, gy + dy);
      if (!t || (t.t !== 'grass' && t.t !== 'tree')) return { ok: false, reason: 'Site must be clear (2×2)' };
    }
  for (let dy = 0; dy < 2; dy++)
    for (let dx = 0; dx < 2; dx++) {
      const t = map[gy + dy][gx + dx];
      t.t = 'plant'; t.lvl = 0; t.origin = { ox: gx, oy: gy };
    }
  return { ok: true, cost, changedMap: true };
}

export function applyTool(map: GameMap, tool: ToolId, gx: number, gy: number): PlaceOutcome {
  const tile = tileAt(map, gx, gy);
  if (!tile) return NOOP;
  if (tool === 'select' || tool === 'pan') return NOOP;
  if (tool === 'bulldoze') {
    if (tile.t === 'grass' || tile.t === 'water') return NOOP;
    if ((tile.t === 'plant') && tile.origin) {
      const { ox, oy } = tile.origin;
      const kind = tile.t;
      for (let dy = 0; dy < 2; dy++)
        for (let dx = 0; dx < 2; dx++) {
          const t = tileAt(map, ox + dx, oy + dy);
          if (t?.t === kind) { t.t = 'grass'; t.origin = null; t.lvl = 0; }
        }
    } else { tile.t = 'grass'; tile.lvl = 0; tile.origin = null; }
    return { ok: true, cost: COST.bulldoze, changedMap: true };
  }
  if (tool === 'plant') return placePlant(map, COST.plant, gx, gy);
  if (tool === 'pump') {
    if (tile.t !== 'grass' && tile.t !== 'tree') return NOOP;
    if (!adjacentToWater(map, gx, gy)) return { ok: false, reason: 'Pump must touch water' };
    tile.t = 'pump'; tile.lvl = 0; tile.origin = { ox: gx, oy: gy };
    return { ok: true, cost: COST.pump, changedMap: true };
  }
  const clearable = tile.t === 'grass' || (tile.t === 'tree' && (tool === 'road' || tool === 'wire' || tool === 'pipe'));
  if (!clearable) return NOOP;
  tile.t = tool; tile.lvl = 0; tile.origin = null;
  return { ok: true, cost: COST[tool], changedMap: true };
}
