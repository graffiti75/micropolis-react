export interface Tile {
  t: TileType;
  /** Underground layer at this cell (independent Z from the surface). */
  under: UnderType;
  lvl: number;
  powered: boolean;
  watered: boolean;
  noise: number;
  origin: { ox: number; oy: number } | null;
  plantId: PlantId | null;
  wasteId: WasteId | null;
  civicId: CivicId | null;
  landmarkId: LandmarkId | null;
  /** Zoned density tier: 1 light, 2 medium, 3 dense. */
  density: number;
  /** True when the building emptied out after prolonged service failure. */
  abandoned: boolean;
  /** Land value 0..1 (zones), recomputed each month. */
  value: number;
  /** Service-coverage bitmask (police/fire/health/edu). */
  services: number;
  /** Terrain elevation 0..1 (static, from map seed). */
  height: number;
  /** Road traffic load 0..1, recomputed from nearby activity. */
  traffic: number;
}
export type PlantId =
  | 'coal' | 'oil' | 'gas' | 'nuclear' | 'wind' | 'solar' | 'microwave' | 'fusion';
export type TileType =
  | 'grass' | 'tree' | 'water' | 'road' | 'wire' | 'pump' | 'station'
  | 'park' | 'plant' | 'waste' | 'civic' | 'landmark' | 'R' | 'C' | 'I';
export type UnderType = 'none' | 'pipe' | 'subway';
export type LandmarkId = 'eiffel';
export type ZoneType = 'R' | 'C' | 'I';
export type ToolId =
  | 'select' | 'pan' | 'bulldoze' | 'road' | 'wire' | 'pipe' | 'pump' | 'subway' | 'station'
  | 'R' | 'C' | 'I' | 'plant' | 'waste' | 'civic' | 'park' | 'landmark';
export type PricedTool = Exclude<ToolId, 'select' | 'pan'>;
export type WasteId = 'landfill' | 'incinerator' | 'recycling';
export type CivicId = 'police' | 'fire' | 'school' | 'hospital';
export type OrdinanceId =
  | 'powerConservation' | 'waterConservation' | 'recyclingProgram' | 'proBusiness'
  | 'homeownerGrants' | 'gambling' | 'beautification' | 'cleanAir';
export type DealId =
  | 'buyPower' | 'sellPower' | 'buyWater' | 'sellWater' | 'exportTrash' | 'importTrash';
export type ViewLayer = 'none' | 'traffic' | 'underground' | 'height' | 'power' | 'landvalue';
export interface Demand { R: number; C: number; I: number; }
export interface TaxRates { R: number; C: number; I: number; }
export type SpeedSetting = 0 | 1 | 2 | 3;
export interface Camera { x: number; y: number; z: number; }
export interface GridPoint { gx: number; gy: number; }
export interface BudgetReport {
  income: { R: number; C: number; I: number; total: number };
  expense: { roads: number; wires: number; pipes: number; subway: number; stations: number; parks: number; plants: number; pumps: number; waste: number; civic: number; ordinances: number; neighbors: number; total: number };
  net: number;
  funds: number;
  taxRates: TaxRates;
}
export interface HudSnapshot {
  funds: number; pop: number; jobs: number; month: number; year: number;
  demand: Demand; taxRates: TaxRates; speed: SpeedSetting; tool: ToolId; godMode: boolean;
  selectedPlant: PlantId; selectedWaste: WasteId; selectedCivic: CivicId;
  selectedDensity: number; selectedLandmark: LandmarkId;
  ordinances: Record<OrdinanceId, boolean>;
  deals: Record<DealId, boolean>;
  layer: ViewLayer;
  monthlyNet: number; inspected: GridPoint | null; mapVersion: number;
  toast: { id: number; text: string } | null;
}
