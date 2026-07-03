import type { PricedTool, TaxRates, ZoneType } from './types';
/** Map is N × N tiles. Mutable: set via setMapSize before (re)building a map. */
export let N = 48;
export function setMapSize(n: number): void { N = n; }
export const MAP_SIZES = [
  { label: 'Tiny', n: 32 },
  { label: 'Small', n: 64 },
  { label: 'Medium', n: 128 },
  { label: 'Large', n: 256 },
  { label: 'Huge', n: 512 },
  { label: 'Colossal', n: 1024 },
] as const;
export const TW = 32;
export const TH = 16;
export const TW2 = TW / 2;
export const TH2 = TH / 2;
export const ORIGIN_Y = 80;
export const PLANT_CAPACITY = 160;
export const PUMP_CAPACITY = 120;
export const NO_WATER_LEVEL_CAP = 2;
export const STARTING_FUNDS = 20_000;
export const DEFAULT_TAX = 9;
export const MIN_TAX = 0;
export const MAX_TAX = 20;
export const defaultTaxRates = (): TaxRates => ({ R: DEFAULT_TAX, C: DEFAULT_TAX, I: DEFAULT_TAX });
export const COST: Record<PricedTool, number> = {
  bulldoze: 5, road: 10, wire: 5, pipe: 8, pump: 800, subway: 25, station: 500,
  R: 30, C: 30, I: 30, plant: 2500, waste: 1500, civic: 2000, park: 60, landmark: 45000,
};
export const SPEED_MS = [0, 2600, 1300, 550] as const;
export const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'] as const;
export const YIELD_PER_LEVEL: Record<ZoneType, number> = { R: 16, C: 8, I: 12 };
export const GARBAGE_PER_LEVEL: Record<ZoneType, number> = { R: 2, C: 1.5, I: 3 };
export const TAX_VALUE: Record<ZoneType, number> = { R: 9, C: 7, I: 6 };
export const TAX_DEMAND_FACTOR = 0.025;
export const MAINTENANCE = { road: 0.2, wire: 0.05, pipe: 0.05, subway: 0.15, station: 8, park: 3, plant: 75, pump: 30, landmark: 40 } as const;
/** Zoning density tiers: cost multiplier + how tall buildings may grow. */
export const DENSITIES: Record<number, { label: string; mult: number; cap: number }> = {
  1: { label: 'Light', mult: 1, cap: 2 },
  2: { label: 'Medium', mult: 3, cap: 4 },
  3: { label: 'Dense', mult: 8, cap: 6 },
};
/** World-px a tile rises per elevation level (terrain relief). */
export const ELEV_STEP = 1.6;
/** Highest terrain level (mountains). */
export const ELEV_MAX = 49; // 50 elevation levels, SC3K-style smooth relief
export const SUBWAY_YEAR = 1910;
export const PALETTE = {
  grass: ['#4d8c45', '#478340', '#549250'],
  water: '#2e6fa3', waterHi: '#4a93c9',
  roadTop: '#4a4a52', roadLine: '#8a8a92',
  wire: '#7a6a4a', pipe: '#3aa0c4',
  parkTop: '#5fae57', concrete: '#777b80',
  zone: { R: '#3f9e5a', C: '#4a86d8', I: '#c8a23a' } as Record<ZoneType, string>,
  wallLight: { R: '#cfd8c8', C: '#aebfd8', I: '#cbb98e' } as Record<ZoneType, string>,
  wallDark: { R: '#9aa894', C: '#7c8ea8', I: '#9a8a62' } as Record<ZoneType, string>,
  roof: { R: '#b05038', C: '#5870a8', I: '#888070' } as Record<ZoneType, string>,
} as const;
