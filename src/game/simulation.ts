import { GARBAGE_PER_LEVEL, MAINTENANCE, N, NO_WATER_LEVEL_CAP, TAX_DEMAND_FACTOR, TAX_VALUE, DEFAULT_TAX, YIELD_PER_LEVEL } from './constants';
import { amenityNear, clamp, isZone, roadNear, type GameMap } from './grid';
import { PLANTS } from './plants';
import { WASTEWORKS } from './wasteworks';
import { recomputePower } from './power';
import { recomputeWater } from './water';
import type { BudgetReport, Demand, TaxRates, ZoneType } from './types';
export interface Census { pop: number; cJobs: number; iJobs: number; jobs: number; plants: number; }
export interface WasteReport { generated: number; capacity: number; ok: boolean; }
export interface MonthResult { census: Census; demand: Demand; budget: BudgetReport; waste: WasteReport; net: number; }
export function takeCensus(map: GameMap): Census {
  let pop = 0, cJobs = 0, iJobs = 0, plants = 0;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const t = map[y][x];
      if (t.t === 'R') pop += t.lvl * YIELD_PER_LEVEL.R;
      else if (t.t === 'C') cJobs += t.lvl * YIELD_PER_LEVEL.C;
      else if (t.t === 'I') iJobs += t.lvl * YIELD_PER_LEVEL.I;
      else if (t.t === 'plant' && t.origin?.ox === x && t.origin?.oy === y) plants++;
    }
  return { pop, cJobs, iJobs, jobs: cJobs + iJobs, plants };
}
export function computeDemand(c: Census, tax: TaxRates): Demand {
  const taxPenalty = (rate: number) => (rate - DEFAULT_TAX) * TAX_DEMAND_FACTOR;
  return {
    R: clamp((c.jobs * 1.1 + 24 - c.pop) / 60 - taxPenalty(tax.R), -1, 1),
    C: clamp((c.pop * 0.3 - c.cJobs) / 40 - taxPenalty(tax.C), -1, 1),
    I: clamp((c.pop * 0.5 - c.iJobs) / 50 - taxPenalty(tax.I), -1, 1),
  };
}
// Nearby pollution from industry, power plants and dirty waste facilities.
export function processWaste(map: GameMap, extraReduce = 0): WasteReport {
  let raw = 0, incinCap = 0, recyclers = 0;
  const landfills: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const t = map[y][x];
      if (isZone(t.t)) { raw += t.lvl * GARBAGE_PER_LEVEL[t.t as ZoneType]; continue; }
      if (t.t !== 'waste' || t.origin?.ox !== x || t.origin?.oy !== y) continue;
      const id = t.wasteId ?? 'landfill';
      if (id === 'incinerator') incinCap += WASTEWORKS.incinerator.capacity;
      else if (id === 'recycling') recyclers++;
      else if (t.lvl < 100) landfills.push({ x, y });
    }
  const reduce = Math.min(0.75, recyclers * WASTEWORKS.recycling.reduce + extraReduce);
  const generated = Math.max(0, raw * (1 - reduce));
  const landfillCap = landfills.length * WASTEWORKS.landfill.capacity;
  const capacity = incinCap + landfillCap;
  const burned = Math.min(generated, incinCap);
  const toBury = Math.max(0, Math.min(generated - burned, landfillCap));
  if (landfills.length > 0 && toBury > 0) {
    const perLandfill = toBury / landfills.length;
    const pctPerTon = 100 / WASTEWORKS.landfill.volume;
    for (const lf of landfills) {
      const cell = map[lf.y][lf.x];
      cell.lvl = Math.min(100, cell.lvl + perLandfill * pctPerTon);
    }
  }
  return { generated: Math.round(generated), capacity: Math.round(capacity), ok: capacity >= generated };
}
export function developZones(map: GameMap, demand: Demand, rand: () => number = Math.random, wasteOk = true): void {
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const t = map[y][x];
      if (!isZone(t.t)) continue;
      const serviced = t.powered && roadNear(map, x, y);
      if (!serviced) { if (t.lvl > 0 && rand() < 0.3) t.lvl--; continue; }
      const d = demand[t.t as ZoneType];
      let growChance = d * 0.45;
      if (amenityNear(map, x, y)) growChance += 0.05;
      if (!wasteOk) growChance *= 0.3;
      const cap = t.watered ? 4 : NO_WATER_LEVEL_CAP;
      if (d > 0 && t.lvl < cap && rand() < growChance) t.lvl++;
      else if (t.lvl > cap && rand() < 0.18) t.lvl--;
      else if (!wasteOk && t.lvl > 1 && rand() < 0.08) t.lvl--;
      else if (d < -0.45 && t.lvl > 0 && rand() < -d * 0.25) t.lvl--;
    }
}
export function computeBudget(map: GameMap, census: Census, tax: TaxRates): BudgetReport {
  let roads = 0, wires = 0, pipes = 0, parks = 0, pumps = 0, plantMaint = 0, wasteMaint = 0;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const t = map[y][x];
      if (t.t === 'road') roads++;
      else if (t.t === 'wire') wires++;
      else if (t.t === 'pipe') pipes++;
      else if (t.t === 'park') parks++;
      else if (t.t === 'pump') pumps++;
      else if (t.t === 'plant' && t.origin?.ox === x && t.origin?.oy === y) plantMaint += PLANTS[t.plantId ?? 'coal'].maint;
      else if (t.t === 'waste' && t.origin?.ox === x && t.origin?.oy === y) wasteMaint += WASTEWORKS[t.wasteId ?? 'landfill'].maint;
    }
  const income = {
    R: Math.round((census.pop * TAX_VALUE.R * tax.R) / 100),
    C: Math.round((census.cJobs * TAX_VALUE.C * tax.C) / 100),
    I: Math.round((census.iJobs * TAX_VALUE.I * tax.I) / 100),
    total: 0,
  };
  income.total = income.R + income.C + income.I;
  const expense = {
    roads: Math.round(roads * MAINTENANCE.road),
    wires: Math.round(wires * MAINTENANCE.wire),
    pipes: Math.round(pipes * MAINTENANCE.pipe),
    parks: Math.round(parks * MAINTENANCE.park),
    plants: Math.round(plantMaint),
    pumps: Math.round(pumps * MAINTENANCE.pump),
    waste: Math.round(wasteMaint),
    total: 0,
  };
  expense.total = expense.roads + expense.wires + expense.pipes + expense.parks + expense.plants + expense.pumps + expense.waste;
  return { income, expense, net: income.total - expense.total, funds: 0, taxRates: { ...tax } };
}
export function simulateMonth(map: GameMap, tax: TaxRates): MonthResult {
  recomputePower(map);
  recomputeWater(map);
  const census = takeCensus(map);
  const demand = computeDemand(census, tax);
  const waste = processWaste(map);
  developZones(map, demand, Math.random, waste.ok);
  const budget = computeBudget(map, census, tax);
  return { census, demand, budget, waste, net: budget.net };
}
