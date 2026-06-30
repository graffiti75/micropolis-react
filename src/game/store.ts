import { COST, MAX_TAX, MIN_TAX, SPEED_MS, STARTING_FUNDS, defaultTaxRates } from './constants';
import { clamp, createMap, type GameMap } from './grid';
import { NewsService } from './news';
import { recomputePower } from './power';
import { recomputeWater } from './water';
import { computeBudget, computeDemand, simulateMonth, takeCensus } from './simulation';
import { applyTool } from './tools';
import { decodeSaveInto, encodeSave, type SaveData } from './save';
import type { BudgetReport, Demand, GridPoint, HudSnapshot, SpeedSetting, TaxRates, ToolId, ZoneType } from './types';

export class GameStore {
  readonly map: GameMap;
  readonly news = new NewsService();
  funds = STARTING_FUNDS;
  pop = 0;
  jobs = 0;
  month = 0;
  year = 2000;
  demand: Demand = { R: 0.4, C: 0, I: 0 };
  taxRates: TaxRates = defaultTaxRates();
  monthlyNet = 0;
  speed: SpeedSetting = 1;
  tool: ToolId = 'select';
  inspected: GridPoint | null = null;

  private mapVersion = 0;
  private toastId = 0;
  private toast: { id: number; text: string } | null = null;
  private listeners = new Set<() => void>();
  private snapshot: HudSnapshot;
  private lastSimAt = 0;
  private inStroke = false;
  private strokeChanged = false;

  constructor() {
    this.map = createMap();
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
      monthlyNet: this.monthlyNet, inspected: this.inspected, mapVersion: this.mapVersion, toast: this.toast,
    };
  }
  private recomputeUtilities(): void {
    recomputePower(this.map);
    recomputeWater(this.map);
  }
  private refreshStats(): void {
    const census = takeCensus(this.map);
    this.pop = census.pop;
    this.jobs = census.jobs;
    this.demand = computeDemand(census, this.taxRates);
  }

  setTool(tool: ToolId): void {
    this.tool = tool;
    if (tool !== 'select') this.inspected = null;
    this.notify();
  }
  setSpeed(speed: SpeedSetting): void { this.speed = speed; this.notify(); }
  togglePause(): void { this.setSpeed(this.speed === 0 ? 1 : 0); }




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
  inspect(point: GridPoint | null): void { this.inspected = point; this.notify(); }
  showToast(text: string): void { this.toast = { id: ++this.toastId, text }; this.notify(); }

  place(gx: number, gy: number): void {
    if (this.tool === 'select') { this.inspect({ gx, gy }); return; }
    if (this.tool === 'pan') return;
    const cost = COST[this.tool];
    if (this.funds < cost) {
      if (!this.inStroke) this.showToast(`Not enough funds (§${cost.toLocaleString()})`);
      return;
    }
    const result = applyTool(this.map, this.tool, gx, gy);
    if (!result.ok) { if (result.reason && !this.inStroke) this.showToast(result.reason); return; }
    if (!result.changedMap) return;
    this.funds -= result.cost;
    this.mapVersion++;
    if (this.tool === 'plant') this.news.push('New power plant comes online …');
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
    const report = computeBudget(this.map, census, this.taxRates);
    report.funds = this.funds;
    return report;
  }

  exportSave(name?: string): SaveData {
    return encodeSave({ map: this.map, funds: this.funds, month: this.month, year: this.year, tax: this.taxRates }, name);
  }
  /** Rebuild this.map in place (preserving the array reference the canvas holds). */
  private rebuildMap(): void {
    const fresh = createMap();
    this.map.length = fresh.length;
    for (let y = 0; y < fresh.length; y++) this.map[y] = fresh[y];
  }

  loadSave(data: SaveData): void {
    this.rebuildMap();
    const scalars = decodeSaveInto(this.map, data);
    this.funds = scalars.funds;
    this.month = scalars.month;
    this.year = scalars.year;
    this.taxRates = { ...scalars.tax };
    this.inspected = null;
    this.recomputeUtilities();
    this.refreshStats();
    this.mapVersion++;
    this.news.push('City loaded from the archives … welcome back, Mayor …');
    this.notify();
  }
  newCity(): void {
    this.rebuildMap();
    this.funds = STARTING_FUNDS;
    this.month = 0;
    this.year = 2000;
    this.taxRates = defaultTaxRates();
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
    const result = simulateMonth(this.map, this.taxRates);
    this.pop = result.census.pop;
    this.jobs = result.census.jobs;
    this.demand = result.demand;
    this.monthlyNet = result.net;
    this.funds += result.net;
    this.month++;
    if (this.month > 11) {
      this.month = 0;
      this.year++;
    }
    this.news.monthly(this.map, this.pop, this.funds);
    this.mapVersion++;
    this.notify();
  }
}
