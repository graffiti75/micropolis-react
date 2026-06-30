import type { WasteId } from './types';

export interface WasteDef {
  id: WasteId;
  name: string;
  icon: string;
  year: number;
  cost: number;
  maint: number;
  /** Garbage handled per month (tons). 0 for recycling. */
  capacity: number;
  /** Total burial volume (tons) before a landfill is full. 0 = never fills. */
  volume: number;
  /** Fraction of city garbage removed at the source (recycling). */
  reduce: number;
  color: string;
  pollution: number;
  blurb: string;
}

export const WASTEWORKS: Record<WasteId, WasteDef> = {
  landfill:    { id: 'landfill',    name: 'Landfill',    icon: '🗑️', year: 1900, cost: 1500, maint: 30,  capacity: 100, volume: 6000, reduce: 0,    color: '#6b5e3a', pollution: 10, blurb: 'Buries trash — fills up over time.' },
  incinerator: { id: 'incinerator', name: 'Incinerator', icon: '🔥', year: 1920, cost: 6000, maint: 120, capacity: 240, volume: 0,    reduce: 0,    color: '#6a6a72', pollution: 14, blurb: 'Burns trash — never fills.' },
  recycling:   { id: 'recycling',   name: 'Recycling',   icon: '♻️', year: 1970, cost: 5000, maint: 90,  capacity: 0,   volume: 0,    reduce: 0.30, color: '#3f8f5a', pollution: 0,  blurb: 'Cuts city garbage 30%.' },
};

export const WASTE_ORDER: WasteId[] = ['landfill', 'incinerator', 'recycling'];
