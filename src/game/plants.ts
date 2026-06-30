import type { PlantId } from './types';

export interface PlantDef {
  id: PlantId;
  name: string;
  icon: string;
  /** First year the plant can be built. */
  year: number;
  cost: number;
  /** Conductive tiles this plant can feed. */
  capacity: number;
  /** Monthly upkeep. */
  maint: number;
  color: string;
  pollution: number;
  blurb: string;
}

export const PLANTS: Record<PlantId, PlantDef> = {
  coal:      { id: 'coal',      name: 'Coal',      icon: '🏭', year: 1900, cost: 2500,  capacity: 160,  maint: 75,  color: '#6a6a70', pollution: 12, blurb: 'Cheap, heavy pollution.' },
  oil:       { id: 'oil',       name: 'Oil',       icon: '🛢️', year: 1900, cost: 3500,  capacity: 220,  maint: 95,  color: '#5b5450', pollution: 14, blurb: 'Pricey, polluting.' },
  gas:       { id: 'gas',       name: 'Gas',       icon: '🔥', year: 1955, cost: 4500,  capacity: 300,  maint: 110, color: '#6d7a72', pollution: 7,  blurb: 'Cleaner burn.' },
  nuclear:   { id: 'nuclear',   name: 'Nuclear',   icon: '☢️', year: 1960, cost: 13000, capacity: 950,  maint: 360, color: '#7e9a8e', pollution: 2,  blurb: 'Massive output, risky.' },
  wind:      { id: 'wind',      name: 'Wind',      icon: '🌀', year: 1980, cost: 1400,  capacity: 70,   maint: 18,  color: '#9fc0cc', pollution: 0,  blurb: 'Clean, low output.' },
  solar:     { id: 'solar',     name: 'Solar',     icon: '🔆', year: 1985, cost: 3200,  capacity: 130,  maint: 28,  color: '#2f5a8c', pollution: 0,  blurb: 'Clean, expensive.' },
  microwave: { id: 'microwave', name: 'Microwave', icon: '📡', year: 2020, cost: 18000, capacity: 1300, maint: 420, color: '#b58a44', pollution: 1,  blurb: 'Space-beamed power.' },
  fusion:    { id: 'fusion',    name: 'Fusion',    icon: '⚛️', year: 2050, cost: 40000, capacity: 3200, maint: 650, color: '#57cdbf', pollution: 0,  blurb: 'Endgame energy.' },
};

export const PLANT_ORDER: PlantId[] = ['coal', 'oil', 'gas', 'wind', 'solar', 'nuclear', 'microwave', 'fusion'];
