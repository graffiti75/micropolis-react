export interface Tile {
  t: TileType;
  lvl: number;
  powered: boolean;
  watered: boolean;
  noise: number;
  origin: { ox: number; oy: number } | null;
  plantId: PlantId | null;
  wasteId: WasteId | null;
}
export type PlantId =
  | 'coal' | 'oil' | 'gas' | 'nuclear' | 'wind' | 'solar' | 'microwave' | 'fusion';
export type TileType =
  | 'grass' | 'tree' | 'water' | 'road' | 'wire' | 'pipe' | 'pump'
  | 'park' | 'plant' | 'waste' | 'R' | 'C' | 'I';
export type ZoneType = 'R' | 'C' | 'I';
export type ToolId =
  | 'select' | 'pan' | 'bulldoze' | 'road' | 'wire' | 'pipe' | 'pump'
  | 'R' | 'C' | 'I' | 'plant' | 'waste' | 'park';
export type PricedTool = Exclude<ToolId, 'select' | 'pan'>;
export type WasteId = 'landfill' | 'incinerator' | 'recycling';
export interface Demand { R: number; C: number; I: number; }
export interface TaxRates { R: number; C: number; I: number; }
export type SpeedSetting = 0 | 1 | 2 | 3;
export interface Camera { x: number; y: number; z: number; }
export interface GridPoint { gx: number; gy: number; }
export interface BudgetReport {
  income: { R: number; C: number; I: number; total: number };
  expense: { roads: number; wires: number; pipes: number; parks: number; plants: number; pumps: number; waste: number; total: number };
  net: number;
  funds: number;
  taxRates: TaxRates;
}
export interface HudSnapshot {
  funds: number; pop: number; jobs: number; month: number; year: number;
  demand: Demand; taxRates: TaxRates; speed: SpeedSetting; tool: ToolId;
  selectedPlant: PlantId; selectedWaste: WasteId;
  monthlyNet: number; inspected: GridPoint | null; mapVersion: number;
  toast: { id: number; text: string } | null;
}
