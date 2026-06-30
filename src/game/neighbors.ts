import type { DealId } from './types';

export interface NeighborEffects {
  powerFlat: number;   // flat power capacity added to your grid (negative = exported)
  waterFlat: number;   // flat water capacity added (negative = exported)
  garbageFlat: number; // tons added to your garbage load (negative = sent away)
  monthly: number;     // net monthly money (negative = income)
}
export const ZERO_NEIGHBOR: NeighborEffects = { powerFlat: 0, waterFlat: 0, garbageFlat: 0, monthly: 0 };

export interface DealDef extends NeighborEffects {
  id: DealId; name: string; neighbor: string; icon: string; blurb: string;
}
export type DealState = Record<DealId, boolean>;

export const DEALS: Record<DealId, DealDef> = {
  buyPower:    { id: 'buyPower',    name: 'Buy Power',      neighbor: 'Greenfield',    icon: '⚡', blurb: 'Import 250 power capacity.', ...ZERO_NEIGHBOR, powerFlat: 250,  monthly: 600 },
  sellPower:   { id: 'sellPower',   name: 'Sell Power',     neighbor: 'Lakeside',      icon: '🔌', blurb: 'Export 300 capacity for income.', ...ZERO_NEIGHBOR, powerFlat: -300, monthly: -500 },
  buyWater:    { id: 'buyWater',    name: 'Buy Water',      neighbor: 'Riverton',      icon: '💧', blurb: 'Import 200 water capacity.', ...ZERO_NEIGHBOR, waterFlat: 200,  monthly: 400 },
  sellWater:   { id: 'sellWater',   name: 'Sell Water',     neighbor: 'Dryden',        icon: '🚰', blurb: 'Export 200 capacity for income.', ...ZERO_NEIGHBOR, waterFlat: -200, monthly: -350 },
  exportTrash: { id: 'exportTrash', name: 'Export Garbage', neighbor: 'Mt. Trashmore', icon: '🚛', blurb: 'Ship 120 tons/mo away.', ...ZERO_NEIGHBOR, garbageFlat: -120, monthly: 500 },
  importTrash: { id: 'importTrash', name: 'Import Garbage', neighbor: 'Sootville',     icon: '♨️', blurb: 'Take 150 tons/mo for income.', ...ZERO_NEIGHBOR, garbageFlat: 150,  monthly: -700 },
};
export const DEAL_ORDER: DealId[] = ['buyPower', 'sellPower', 'buyWater', 'sellWater', 'exportTrash', 'importTrash'];

export const defaultDeals = (): DealState =>
  Object.fromEntries(DEAL_ORDER.map((id) => [id, false])) as DealState;

export function aggregateDeals(s: DealState): NeighborEffects {
  const e: NeighborEffects = { ...ZERO_NEIGHBOR };
  for (const id of DEAL_ORDER) {
    if (!s[id]) continue;
    const d = DEALS[id];
    e.powerFlat += d.powerFlat; e.waterFlat += d.waterFlat;
    e.garbageFlat += d.garbageFlat; e.monthly += d.monthly;
  }
  return e;
}
