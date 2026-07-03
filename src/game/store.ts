import { COST, DENSITIES, MAX_TAX, MIN_TAX, SPEED_MS, STARTING_FUNDS, defaultTaxRates, setMapSize } from './constants';
import { clamp, createMap, type GameMap } from './grid';
import { NewsService } from './news';
import { recomputePower } from './power';
import { recomputeWater } from './water';
import { computeBudget, computeDemand, computeServices, computeTraffic, simulateMonth, takeCensus } from './simulation';
import { applyTool } from './tools';
import { PLANTS, PLANT_ORDER } from './plants';
import { WASTEWORKS, WASTE_ORDER } from './wasteworks';
import { CIVICS, CIVIC_ORDER } from './civics';
import { LANDMARKS } from './landmarks';
import { ORDINANCES, aggregateOrdinances, defaultOrdinances, ordinanceMonthlyCost, type OrdinanceState } from './ordinances';
import { DEALS, aggregateDeals, defaultDeals, type DealState } from './neighbors';
import { decodeSaveInto, encodeSave, saveSize, type SaveData } from './save';
import type { BudgetReport, CivicId, LandmarkId, DealId, Demand, GridPoint, HudSnapshot, OrdinanceId, PlantId, SpeedSetting, TaxRates, ToolId, ViewLayer, WasteId, ZoneType } from './types';

export class GameStore {
  readonly map: GameMap;
  readonly news = new NewsService();
  funds = STARTING_FUNDS;
  pop = 0;
  jobs = 0;
  month = 0;
  year = 1900;
  demand: Demand = { R: 0.4, C: 0, I: 0 };
  taxRates: TaxRates = defaultTaxRates();
  ordinances: OrdinanceState = defaultOrdinances();
  deals: DealState = defaultDeals();
  monthlyNet = 0;
  speed: SpeedSetting = 1;
  tool: ToolId = 'select';
  layer: ViewLayer = 'none';
  godMode = false;
  selectedPlant: PlantId = 'coal';
  selectedWaste: WasteId = 'landfill';
  selectedCivic: CivicId = 'police';
  selectedDensity = 1;
  selectedLandmark: LandmarkId = 'eiffel';
  inspected: GridPoint | null = null;

  private mapVersion = 0;
  private seed = 1337;
  private toastId = 0;
  private toast: { id: number; text: string } | null = null;
  private listeners = new Set<() => void>();
  private snapshot: HudSnapshot;
  private lastSimAt = 0;
  private inStroke = false;
  private strokeChanged = false;

  constructor() {
    this.map = createMap(this.seed);
    this.recomputeUtilities();
    this.news.push('Breaking ground on a brand-new city … good luck, Mayor …');
    this.snapshot = this.buildSnapshot();
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getSnapshot = (): HudSnapshot => this.snapshot;

  private notify(): void {
    this.snapshot = this.buildSnapshot();
    for (const l of this.listeners) l();
  }
  private buildSnapshot(): HudSnapshot {
    return {
      funds: this.funds, pop: this.pop, jobs: this.jobs, month: this.month, year: this.year,
      demand: { ...this.demand }, taxRates: { ...this.taxRates }, speed: this.speed, tool: this.tool,
      selectedPlant: this.selectedPlant, selectedWaste: this.selectedWaste, selectedCivic: this.selectedCivic, selectedDensity: this.selectedDensity, selectedLandmark: this.selectedLandmark,
      ordinances: { ...this.ordinances },
      deals: { ...this.deals },
      layer: this.layer,
      godMode: this.godMode,
      monthlyNet: this.monthlyNet, inspected: this.inspected, mapVersion: this.mapVersion, toast: this.toast,
    };
  }
  private recomputeUtilities(): void {
    const eff = aggregateOrdinances(this.ordinances);
    const nb = aggregateDeals(this.deals);
    recomputePower(this.map, 1 + eff.powerBoost, nb.powerFlat);
    recomputeWater(this.map, 1 + eff.waterBoost, nb.waterFlat);
    computeServices(this.map, eff.valueDelta, 1 - eff.pollutionRelief);
    computeTraffic(this.map);
  }
  private refreshStats(): void {
    const census = takeCensus(this.map);
    this.pop = census.pop;
    this.jobs = census.jobs;
    this.demand = computeDemand(census, this.taxRates, aggregateOrdinances(this.ordinances));
  }

  setTool(tool: ToolId): void {
    this.tool = tool;
    if (tool !== 'select') this.inspected = null;
    // Pipes & subway live on the Z-axis below the surface: editing them always shows the underground view.
    if (tool === 'pipe' || tool === 'subway') this.layer = 'underground';
    else if (tool !== 'select' && tool !== 'pan' && tool !== 'bulldoze' && this.layer === 'underground') this.layer = 'none';
    this.notify();
  }
  setSpeed(speed: SpeedSetting): void { this.speed = speed; this.notify(); }
  togglePause(): void { this.setSpeed(this.speed === 0 ? 1 : 0); }
  setLayer(layer: ViewLayer): void { this.layer = layer; this.notify(); }
  toggleGodMode(): void {
    this.godMode = !this.godMode;
    this.news.push(this.godMode ? 'GOD MODE: every technology unlocked … physics files a complaint …' : 'God mode off … timeline restored …');
    this.notify();
  }

  setPlant(id: PlantId): void {
    if (!this.godMode && PLANTS[id].year > this.year) {
      this.showToast(`${PLANTS[id].name} unlocks in ${PLANTS[id].year}`);
      return;
    }
    this.selectedPlant = id;
    this.tool = 'plant';
    this.inspected = null;
    this.notify();
  }

  setWaste(id: WasteId): void {
    if (!this.godMode && WASTEWORKS[id].year > this.year) {
      this.showToast(`${WASTEWORKS[id].name} unlocks in ${WASTEWORKS[id].year}`);
      return;
    }
    this.selectedWaste = id;
    this.tool = 'waste';
    this.inspected = null;
    this.notify();
  }

  setZone(zone: 'R' | 'C' | 'I', density: number): void {
    this.selectedDensity = density;
    this.setTool(zone);
  }
  setLandmark(id: LandmarkId): void {
    this.selectedLandmark = id;
    this.setTool('landmark');
  }
  setCivic(id: CivicId): void {
    if (!this.godMode && CIVICS[id].year > this.year) {
      this.showToast(`${CIVICS[id].name} unlocks in ${CIVICS[id].year}`);
      return;
    }
    this.selectedCivic = id;
    this.tool = 'civic';
    this.inspected = null;
    this.notify();
  }

  beginStroke(): void { this.inStroke = true; this.strokeChanged = false; }
  endStroke(): void {
    this.inStroke = false;
    if (this.strokeChanged) {
      this.strokeChanged = false;
      this.recomputeUtilities();
      this.notify();
    }
  }

  setTaxRate(zone: ZoneType, rate: number): void {
    this.taxRates[zone] = clamp(Math.round(rate), MIN_TAX, MAX_TAX);
    this.notify();
  }
  toggleOrdinance(id: OrdinanceId): void {
    if (!this.godMode && ORDINANCES[id].year > this.year) {
      this.showToast(`${ORDINANCES[id].name} unlocks in ${ORDINANCES[id].year}`);
      return;
    }
    this.ordinances[id] = !this.ordinances[id];
    this.recomputeUtilities();
    this.refreshStats();
    this.news.push(`${ORDINANCES[id].name} ${this.ordinances[id] ? 'enacted' : 'repealed'} …`);
    this.notify();
  }
  toggleDeal(id: DealId): void {
    this.deals[id] = !this.deals[id];
    this.recomputeUtilities();
    this.refreshStats();
    this.news.push(`Deal with ${DEALS[id].neighbor} ${this.deals[id] ? 'signed' : 'cancelled'} …`);
    this.notify();
  }
  inspect(point: GridPoint | null): void { this.inspected = point; this.notify(); }
  showToast(text: string): void { this.toast = { id: ++this.toastId, text }; this.notify(); }

  place(gx: number, gy: number): void {
    if (this.tool === 'select') { this.inspect({ gx, gy }); return; }
    if (this.tool === 'pan') return;
    const cost = this.tool === 'plant' ? PLANTS[this.selectedPlant].cost
      : this.tool === 'waste' ? WASTEWORKS[this.selectedWaste].cost
      : this.tool === 'civic' ? CIVICS[this.selectedCivic].cost
      : this.tool === 'landmark' ? LANDMARKS[this.selectedLandmark].cost
      : (this.tool === 'R' || this.tool === 'C' || this.tool === 'I') ? COST[this.tool] * DENSITIES[this.selectedDensity].mult
      : COST[this.tool];
    if (!this.godMode && this.funds < cost) {
      if (!this.inStroke) this.showToast(`Not enough funds (§${cost.toLocaleString()})`);
      return;
    }
    const buildId = this.tool === 'plant' ? this.selectedPlant
      : this.tool === 'waste' ? this.selectedWaste
      : this.tool === 'civic' ? this.selectedCivic
      : this.tool === 'landmark' ? this.selectedLandmark
      : undefined;
    const result = applyTool(this.map, this.tool, gx, gy, buildId, this.layer === 'underground', this.godMode);
    if (!result.ok) { if (result.reason && !this.inStroke) this.showToast(result.reason); return; }
    if (!result.changedMap) return;
    if (this.tool === 'R' || this.tool === 'C' || this.tool === 'I') this.map[gy][gx].density = this.selectedDensity;
    // God Mode builds for free — the whole point is unrestricted testing of every unit.
    if (!this.godMode) {
      if (this.tool === 'R' || this.tool === 'C' || this.tool === 'I') this.funds -= COST[this.tool] * DENSITIES[this.selectedDensity].mult;
      else this.funds -= result.cost;
    }
    this.mapVersion++;
    if (this.tool === 'plant') this.news.push(`New ${PLANTS[this.selectedPlant].name} plant comes online …`);
    else if (this.tool === 'waste') this.news.push(`New ${WASTEWORKS[this.selectedWaste].name} opens … not in my backyard …`);
    else if (this.tool === 'civic') this.news.push(`New ${CIVICS[this.selectedCivic].name} now serving the city …`);
    else if (this.tool === 'station') this.news.push('Subway station opens … mind the gap …');
    else if (this.tool === 'landmark') this.news.push(`${LANDMARKS[this.selectedLandmark].name} rises over the skyline … postcards sell out citywide …`);
    else if (this.tool === 'pump') this.news.push('New water pump starts drawing from the lake … fish unimpressed …');
    if (this.inStroke) {
      this.strokeChanged = true;
    } else {
      this.recomputeUtilities();
      this.notify();
    }
  }

  getBudgetReport(): BudgetReport {
    const census = takeCensus(this.map);
    const report = computeBudget(this.map, census, this.taxRates, ordinanceMonthlyCost(this.ordinances, census.pop), aggregateDeals(this.deals).monthly);
    report.funds = this.funds;
    return report;
  }

  exportSave(name?: string): SaveData {
    return encodeSave({ map: this.map, seed: this.seed, funds: this.funds, month: this.month, year: this.year, tax: this.taxRates, ordinances: this.ordinances, deals: this.deals }, name);
  }
  /** Rebuild this.map in place (preserving the array reference the canvas holds). */
  private rebuildMap(seed: number): void {
    const fresh = createMap(seed);
    this.map.length = fresh.length;
    for (let y = 0; y < fresh.length; y++) this.map[y] = fresh[y];
  }

  loadSave(data: SaveData): void {
    setMapSize(saveSize(data));
    this.seed = data.seed ?? 1337;
    this.rebuildMap(this.seed);
    const scalars = decodeSaveInto(this.map, data);
    this.funds = scalars.funds;
    this.month = scalars.month;
    this.year = scalars.year;
    this.taxRates = { ...scalars.tax };
    this.ordinances = scalars.ordinances;
    this.deals = scalars.deals;
    this.inspected = null;
    this.recomputeUtilities();
    this.refreshStats();
    this.mapVersion++;
    this.news.push('City loaded from the archives … welcome back, Mayor …');
    this.notify();
  }
  newCity(seed = (Math.random() * 2 ** 31) | 0, n?: number): void {
    if (n) setMapSize(n);
    this.seed = seed;
    this.rebuildMap(seed);
    this.funds = STARTING_FUNDS;
    this.month = 0;
    this.year = 1900;
    this.taxRates = defaultTaxRates();
    this.ordinances = defaultOrdinances();
    this.deals = defaultDeals();
    this.selectedPlant = 'coal';
    this.selectedWaste = 'landfill';
    this.selectedCivic = 'police';
    this.inspected = null;
    this.recomputeUtilities();
    this.refreshStats();
    this.mapVersion++;
    this.news.push('Bulldozers level the old town … a fresh start beckons …');
    this.notify();
  }

  tick(now: number): void {
    if (this.speed === 0) { this.lastSimAt = now; return; }
    if (now - this.lastSimAt < SPEED_MS[this.speed]) return;
    this.lastSimAt = now;
    const eff = aggregateOrdinances(this.ordinances);
    const result = simulateMonth(this.map, this.taxRates, eff, ordinanceMonthlyCost(this.ordinances, this.pop), aggregateDeals(this.deals));
    this.pop = result.census.pop;
    this.jobs = result.census.jobs;
    this.demand = result.demand;
    this.monthlyNet = result.net;
    this.funds += result.net;
    this.month++;
    if (this.month > 11) {
      this.month = 0;
      this.year++;
      for (const id of PLANT_ORDER)
        if (PLANTS[id].year === this.year) this.news.push(`${PLANTS[id].name} power is now available!`);
      for (const id of WASTE_ORDER)
        if (WASTEWORKS[id].year === this.year) this.news.push(`${WASTEWORKS[id].name} is now available!`);
      for (const id of CIVIC_ORDER)
        if (CIVICS[id].year === this.year) this.news.push(`${CIVICS[id].name} is now available!`);
    }
    this.news.monthly(this.map, this.pop, this.funds, result.waste.ok);
    this.mapVersion++;
    this.notify();
  }
}
