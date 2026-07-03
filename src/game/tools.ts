import { COST, N } from './constants';
import { adjacentToWater, tileAt, type GameMap } from './grid';
import { PLANTS } from './plants';
import { WASTEWORKS } from './wasteworks';
import { CIVICS } from './civics';
import { LANDMARKS } from './landmarks';
import type { CivicId, LandmarkId, PlantId, ToolId, WasteId } from './types';
export type PlaceOutcome = { ok: true; cost: number; changedMap: boolean } | { ok: false; reason?: string };
const NOOP: PlaceOutcome = { ok: true, cost: 0, changedMap: false };

// All 2x2 facilities share placement/footprint logic.
function placeFacility(map: GameMap, kind: 'plant' | 'waste' | 'civic' | 'landmark', id: string, cost: number, gx: number, gy: number): PlaceOutcome {
  if (gx >= N - 1 || gy >= N - 1) return { ok: false, reason: 'No room here' };
  for (let dy = 0; dy < 2; dy++)
    for (let dx = 0; dx < 2; dx++) {
      const t = tileAt(map, gx + dx, gy + dy);
      if (!t || (t.t !== 'grass' && t.t !== 'tree')) return { ok: false, reason: 'Site must be clear (2×2)' };
    }
  for (let dy = 0; dy < 2; dy++)
    for (let dx = 0; dx < 2; dx++) {
      const t = map[gy + dy][gx + dx];
      t.t = kind; t.lvl = 0; t.origin = { ox: gx, oy: gy };
      t.plantId = kind === 'plant' ? (id as PlantId) : null;
      t.wasteId = kind === 'waste' ? (id as WasteId) : null;
      t.civicId = kind === 'civic' ? (id as CivicId) : null;
      t.landmarkId = kind === 'landmark' ? (id as LandmarkId) : null;
    }
  return { ok: true, cost, changedMap: true };
}

export function applyTool(map: GameMap, tool: ToolId, gx: number, gy: number, buildId?: PlantId | WasteId | CivicId | LandmarkId, underground = false, god = false): PlaceOutcome {
  const tile = tileAt(map, gx, gy);
  if (!tile) return NOOP;
  if (tool === 'select' || tool === 'pan') return NOOP;
  if (tool === 'pipe' || tool === 'subway') {
    if (tile.t === 'water') return { ok: false, reason: 'Cannot dig under the lake' };
    if (tile.under === tool) return NOOP;
    if (tile.under !== 'none') return { ok: false, reason: 'Underground space occupied' };
    tile.under = tool;
    return { ok: true, cost: COST[tool], changedMap: true };
  }
  if (tool === 'station') {
    if (tile.t !== 'grass' && tile.t !== 'tree') return NOOP;
    tile.t = 'station'; tile.lvl = 0; tile.origin = { ox: gx, oy: gy };
    return { ok: true, cost: COST.station, changedMap: true };
  }
  if (tool === 'bulldoze') {
    if (underground) {
      if (tile.under === 'none') return NOOP;
      tile.under = 'none';
      return { ok: true, cost: COST.bulldoze, changedMap: true };
    }
    if (tile.t === 'grass' || tile.t === 'water') return NOOP;
    if ((tile.t === 'plant' || tile.t === 'waste' || tile.t === 'civic' || tile.t === 'landmark') && tile.origin) {
      const { ox, oy } = tile.origin;
      const kind = tile.t;
      for (let dy = 0; dy < 2; dy++)
        for (let dx = 0; dx < 2; dx++) {
          const t = tileAt(map, ox + dx, oy + dy);
          if (t?.t === kind) { t.t = 'grass'; t.origin = null; t.lvl = 0; t.plantId = null; t.wasteId = null; t.civicId = null; t.landmarkId = null; }
        }
    } else { tile.t = 'grass'; tile.lvl = 0; tile.origin = null; tile.plantId = null; tile.wasteId = null; tile.civicId = null; tile.landmarkId = null; }
    return { ok: true, cost: COST.bulldoze, changedMap: true };
  }
  if (tool === 'plant') {
    const def = PLANTS[(buildId as PlantId) ?? 'coal'];
    return placeFacility(map, 'plant', def.id, def.cost, gx, gy);
  }
  if (tool === 'waste') {
    const def = WASTEWORKS[(buildId as WasteId) ?? 'landfill'];
    return placeFacility(map, 'waste', def.id, def.cost, gx, gy);
  }
  if (tool === 'civic') {
    const def = CIVICS[(buildId as CivicId) ?? 'police'];
    return placeFacility(map, 'civic', def.id, def.cost, gx, gy);
  }
  if (tool === 'landmark') {
    const def = LANDMARKS[(buildId as LandmarkId) ?? 'eiffel'];
    return placeFacility(map, 'landmark', def.id, def.cost, gx, gy);
  }
  if (tool === 'pump') {
    if (tile.t !== 'grass' && tile.t !== 'tree') return NOOP;
    if (!god && !adjacentToWater(map, gx, gy)) return { ok: false, reason: 'Pump must touch water' };
    tile.t = 'pump'; tile.lvl = 0; tile.origin = { ox: gx, oy: gy };
    return { ok: true, cost: COST.pump, changedMap: true };
  }
  const clearable = tile.t === 'grass' || (tile.t === 'tree' && (tool === 'road' || tool === 'wire'));
  if (!clearable) return NOOP;
  tile.t = tool; tile.lvl = 0; tile.origin = null;
  return { ok: true, cost: COST[tool], changedMap: true };
}
