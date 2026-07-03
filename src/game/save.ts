import { N } from './constants';
import { tileNoise } from './rng';
import type { GameMap } from './grid';
import type { TaxRates, TileType, PlantId, WasteId, CivicId, LandmarkId, OrdinanceId, DealId } from './types';
import { ORDINANCE_ORDER, defaultOrdinances, type OrdinanceState } from './ordinances';
import { DEAL_ORDER, defaultDeals, type DealState } from './neighbors';
export const SAVE_VERSION = 5;
const STORAGE_PREFIX = 'microopolis:save:';
// NOTE: index 10 was surface 'pipe' in saves v<=3; kept for migration (pipes now live underground).
const TYPE_CODES: (TileType | 'pipe')[] = ['grass','tree','water','road','wire','park','plant','R','C','I','pipe','pump','waste','civic','station','landmark'];
const UNDER_CODES = ['none','pipe','subway'] as const;
const CODE_OF = new Map<TileType | 'pipe', number>(TYPE_CODES.map((t, i) => [t, i]));
export interface SaveData {
  v: number; name?: string; ts?: number; size?: number; seed?: number;
  funds: number; month: number; year: number; tax: TaxRates; ordinances?: OrdinanceId[]; deals?: DealId[];
  cells: number[]; levels: number[]; under?: number[]; dens?: number[]; ab?: number[]; origins: Array<[number, number, number, string?]>;
}
/** Map dimension a save was made at (older saves infer it from cell count). */
export function saveSize(save: SaveData): number {
  return save.size ?? Math.round(Math.sqrt(save.cells.length));
}
export interface SaveInput { map: GameMap; seed: number; funds: number; month: number; year: number; tax: TaxRates; ordinances: OrdinanceState; deals: DealState; }
export function encodeSave(input: SaveInput, name?: string): SaveData {
  const cells: number[] = new Array(N * N);
  const levels: number[] = new Array(N * N);
  const under: number[] = new Array(N * N);
  const dens: number[] = new Array(N * N);
  const ab: number[] = new Array(N * N);
  const origins: Array<[number, number, number, string?]> = [];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const t = input.map[y][x];
      cells[i] = CODE_OF.get(t.t) ?? 0;
      levels[i] = t.lvl;
      under[i] = t.under === 'pipe' ? 1 : t.under === 'subway' ? 2 : 0;
      dens[i] = t.density ?? 1;
      ab[i] = t.abandoned ? 1 : 0;
      if (t.origin) {
        if (t.t === 'plant') origins.push([i, t.origin.ox, t.origin.oy, t.plantId ?? 'coal']);
        else if (t.t === 'waste') origins.push([i, t.origin.ox, t.origin.oy, t.wasteId ?? 'landfill']);
        else if (t.t === 'civic') origins.push([i, t.origin.ox, t.origin.oy, t.civicId ?? 'police']);
        else if (t.t === 'landmark') origins.push([i, t.origin.ox, t.origin.oy, t.landmarkId ?? 'eiffel']);
        else origins.push([i, t.origin.ox, t.origin.oy]);
      }
    }
  return { v: SAVE_VERSION, name, ts: Date.now(), size: N, seed: input.seed, funds: input.funds, month: input.month, year: input.year, tax: { ...input.tax }, ordinances: ORDINANCE_ORDER.filter((id) => input.ordinances[id]), deals: DEAL_ORDER.filter((id) => input.deals[id]), cells, levels, under, dens, ab, origins };
}
export function decodeSaveInto(map: GameMap, save: SaveData): Omit<SaveInput, 'map' | 'seed'> {
  if (!save || save.cells?.length !== N * N) throw new Error('Save file is corrupt or from a different map size.');
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const t = map[y][x];
      const decoded = TYPE_CODES[save.cells[i]] ?? 'grass';
      t.under = UNDER_CODES[save.under?.[i] ?? 0] ?? 'none';
      if (decoded === 'pipe') { t.t = 'grass'; t.under = 'pipe'; } // migrate v<=3 surface pipes underground
      else t.t = decoded;
      t.lvl = save.levels[i] ?? 0;
      t.density = save.dens?.[i] ?? 1;
      t.abandoned = (save.ab?.[i] ?? 0) === 1;
      t.origin = null; t.powered = false; t.watered = false; t.plantId = null; t.wasteId = null; t.civicId = null; t.landmarkId = null; t.value = 0; t.services = 0; t.noise = tileNoise(x, y);
    }
  for (const e of save.origins ?? []) {
    const [i, ox, oy] = e;
    const y = Math.floor(i / N), x = i % N;
    if (map[y]?.[x]) {
      map[y][x].origin = { ox, oy };
      if (e[3]) {
        if (map[y][x].t === 'plant') map[y][x].plantId = e[3] as PlantId;
        else if (map[y][x].t === 'waste') map[y][x].wasteId = e[3] as WasteId;
        else if (map[y][x].t === 'civic') map[y][x].civicId = e[3] as CivicId;
      else if (map[y][x].t === 'landmark') map[y][x].landmarkId = e[3] as LandmarkId;
      }
    }
  }
  const ordinances = defaultOrdinances();
  for (const id of save.ordinances ?? []) if (id in ordinances) ordinances[id] = true;
  const deals = defaultDeals();
  for (const id of save.deals ?? []) if (id in deals) deals[id] = true;
  return { funds: save.funds ?? 0, month: save.month ?? 0, year: save.year ?? 1900, tax: save.tax ?? { R: 9, C: 9, I: 9 }, ordinances, deals };
}
export interface SaveSlot { key: string; name: string; ts: number; year: number; funds: number; }
export function listSaves(): SaveSlot[] {
  const slots: SaveSlot[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(STORAGE_PREFIX)) continue;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const data = JSON.parse(raw) as SaveData;
      slots.push({ key, name: data.name ?? key.slice(STORAGE_PREFIX.length), ts: data.ts ?? 0, year: data.year ?? 0, funds: data.funds ?? 0 });
    }
  } catch { /* localStorage unavailable */ }
  return slots.sort((a, b) => b.ts - a.ts);
}
export function saveToSlot(name: string, data: SaveData): void {
  data.name = name;
  localStorage.setItem(STORAGE_PREFIX + name, JSON.stringify(data));
}
export function loadFromSlot(key: string): SaveData {
  const raw = localStorage.getItem(key);
  if (!raw) throw new Error('Save not found.');
  return JSON.parse(raw) as SaveData;
}
export function deleteSlot(key: string): void { localStorage.removeItem(key); }
export function downloadSave(data: SaveData, filename = 'microopolis.city.json'): void {
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
export function parseSaveFile(text: string): SaveData {
  const data = JSON.parse(text) as SaveData;
  const n = saveSize(data);
  if (!data?.cells || data.cells.length !== n * n) throw new Error('Not a valid Microopolis save.');
  return data;
}
