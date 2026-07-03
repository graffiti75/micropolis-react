import { DENSITIES, GARBAGE_PER_LEVEL, MAINTENANCE, N, NO_WATER_LEVEL_CAP, TAX_DEMAND_FACTOR, TAX_VALUE, DEFAULT_TAX, YIELD_PER_LEVEL } from './constants';
import { amenityNear, clamp, isZone, roadNear, tileAt, type GameMap } from './grid';
import { PLANTS } from './plants';
import { WASTEWORKS } from './wasteworks';
import { CIVICS, S_POLICE, S_FIRE, S_HEALTH, S_EDU } from './civics';
import { LANDMARKS } from './landmarks';
import { ZERO_EFFECTS, type OrdEffects } from './ordinances';
import { ZERO_NEIGHBOR, type NeighborEffects } from './neighbors';
import { recomputePower } from './power';
import { recomputeWater } from './water';
import { applyTransitRelief } from './transit';
import type { BudgetReport, Demand, TaxRates, ZoneType } from './types';
export interface Census { pop: number; cJobs: number; iJobs: number; jobs: number; plants: number; }
export interface WasteReport { generated: number; capacity: number; ok: boolean; }
export interface MonthResult { census: Census; demand: Demand; budget: BudgetReport; waste: WasteReport; net: number; }
export function takeCensus(map: GameMap): Census {
  let pop = 0, cJobs = 0, iJobs = 0, plants = 0;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const t = map[y][x];
      if (isZone(t.t) && t.abandoned) continue; // empty husks pay no tax, house no one
      if (t.t === 'R') pop += t.lvl * YIELD_PER_LEVEL.R;
      else if (t.t === 'C') cJobs += t.lvl * YIELD_PER_LEVEL.C;
      else if (t.t === 'I') iJobs += t.lvl * YIELD_PER_LEVEL.I;
      else if (t.t === 'plant' && t.origin?.ox === x && t.origin?.oy === y) plants++;
    }
  return { pop, cJobs, iJobs, jobs: cJobs + iJobs, plants };
}
export function computeDemand(c: Census, tax: TaxRates, eff: OrdEffects = ZERO_EFFECTS): Demand {
  const taxPenalty = (rate: number) => (rate - DEFAULT_TAX) * TAX_DEMAND_FACTOR;
  return {
    R: clamp((c.jobs * 1.1 + 24 - c.pop) / 60 - taxPenalty(tax.R) + eff.demandR, -1, 1),
    C: clamp((c.pop * 0.3 - c.cJobs) / 40 - taxPenalty(tax.C) + eff.demandC, -1, 1),
    I: clamp((c.pop * 0.5 - c.iJobs) / 50 - taxPenalty(tax.I) + eff.demandI, -1, 1),
  };
}
// Nearby pollution from industry, power plants and dirty waste facilities.
function pollutionNear(map: GameMap, x: number, y: number): number {
  let p = 0;
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -4; dx <= 4; dx++) {
      const t = tileAt(map, x + dx, y + dy);
      if (!t) continue;
      if (t.t === 'I') p += 0.012 * t.lvl;
      else if (t.t === 'plant') p += 0.02;
      else if (t.t === 'waste' && t.wasteId !== 'recycling') p += 0.02;
    }
  return Math.min(0.4, p);
}
// Stamp service coverage from powered civic buildings, then derive land value for zones.
export function computeServices(map: GameMap, valueDelta = 0, pollutionMult = 1): void {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { map[y][x].services = 0; map[y][x].value = 0; }
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const t = map[y][x];
      if (t.t !== 'civic' || t.origin?.ox !== x || t.origin?.oy !== y || !t.powered) continue;
      const def = CIVICS[t.civicId ?? 'police'];
      const r = def.radius, r2 = r * r;
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy > r2) continue;
          const c = tileAt(map, x + dx, y + dy);
          if (c) c.services |= def.service;
        }
    }
  const lms: Array<[number, number, number]> = [];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const t = map[y][x];
      if (t.t === 'landmark' && t.origin?.ox === x && t.origin?.oy === y) lms.push([x, y, LANDMARKS[t.landmarkId ?? 'eiffel'].radius]);
    }
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const t = map[y][x];
      if (!isZone(t.t)) continue;
      let v = 0.45;
      for (const [lx, ly, lr] of lms)
        if ((x - lx) * (x - lx) + (y - ly) * (y - ly) <= lr * lr) { v += 0.2; break; } // landmark prestige
      blight: for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const q = tileAt(map, x + dx, y + dy);
          if (q && isZone(q.t) && q.abandoned) { v -= 0.13; break blight; } // boarded-up neighbors drag value
        }
      if (amenityNear(map, x, y)) v += 0.15;
      if (roadNear(map, x, y)) v += 0.05;
      const s = t.services;
      if (s & S_POLICE) v += 0.10;
      if (s & S_FIRE) v += 0.07;
      if (s & S_HEALTH) v += 0.10;
      if (s & S_EDU) v += 0.13;
      v -= pollutionNear(map, x, y) * pollutionMult;
      v += valueDelta;
      t.value = clamp(v, 0, 1);
    }
}
export function processWaste(map: GameMap, extraReduce = 0, extraGarbage = 0): WasteReport {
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
  const generated = Math.max(0, raw * (1 - reduce) + extraGarbage);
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
      if (t.lvl === 0) t.abandoned = false;
      const serviced = t.powered && roadNear(map, x, y);
      if (!serviced) {
        if (t.lvl > 0 && rand() < 0.3) t.lvl--;
        if (t.lvl >= 1 && rand() < 0.12) t.abandoned = true; // prolonged failure empties the building
        continue;
      }
      const d = demand[t.t as ZoneType];
      if (t.abandoned) {
        if (d > 0.1 && rand() < 0.25) t.abandoned = false; // reoccupied when services + demand return
        else continue;
      }
      const v = t.value;
      let growChance = d * 0.45 * (0.55 + v * 0.9); // land value drives desirability
      if (amenityNear(map, x, y)) growChance += 0.05;
      if (!wasteOk) growChance *= 0.3;
      const dens = DENSITIES[t.density] ?? DENSITIES[1];
      const valueCap = v >= 0.8 ? 6 : v >= 0.5 ? 4 : 2; // poor land value caps development
      const cap = Math.min(dens.cap, valueCap, t.watered ? 9 : NO_WATER_LEVEL_CAP);
      if (d > 0 && t.lvl < cap && rand() < growChance) t.lvl++;
      else if (t.lvl > cap && rand() < 0.18) t.lvl--;
      else if (!wasteOk && t.lvl > 1 && rand() < 0.08) t.lvl--;
      else if (d < -0.45 && t.lvl > 0 && rand() < -d * 0.25) t.lvl--;
    }
}
export function computeBudget(map: GameMap, census: Census, tax: TaxRates, ordinanceCost = 0, neighborCost = 0): BudgetReport {
  let roads = 0, wires = 0, pipes = 0, subway = 0, stations = 0, parks = 0, pumps = 0, plantMaint = 0, wasteMaint = 0, civicMaint = 0;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const t = map[y][x];
      if (t.under === 'pipe') pipes++;
      else if (t.under === 'subway') subway++;
      if (t.t === 'road') roads++;
      else if (t.t === 'wire') wires++;
      else if (t.t === 'station') stations++;
      else if (t.t === 'park') parks++;
      else if (t.t === 'pump') pumps++;
      else if (t.t === 'plant' && t.origin?.ox === x && t.origin?.oy === y) plantMaint += PLANTS[t.plantId ?? 'coal'].maint;
      else if (t.t === 'waste' && t.origin?.ox === x && t.origin?.oy === y) wasteMaint += WASTEWORKS[t.wasteId ?? 'landfill'].maint;
      else if (t.t === 'civic' && t.origin?.ox === x && t.origin?.oy === y) civicMaint += CIVICS[t.civicId ?? 'police'].maint;
      else if (t.t === 'landmark' && t.origin?.ox === x && t.origin?.oy === y) civicMaint += LANDMARKS[t.landmarkId ?? 'eiffel'].maint;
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
    subway: Math.round(subway * MAINTENANCE.subway),
    stations: Math.round(stations * MAINTENANCE.station),
    parks: Math.round(parks * MAINTENANCE.park),
    plants: Math.round(plantMaint),
    pumps: Math.round(pumps * MAINTENANCE.pump),
    waste: Math.round(wasteMaint),
    civic: Math.round(civicMaint),
    ordinances: Math.round(ordinanceCost),
    neighbors: Math.round(neighborCost),
    total: 0,
  };
  expense.total = expense.roads + expense.wires + expense.pipes + expense.subway + expense.stations + expense.parks + expense.plants + expense.pumps + expense.waste + expense.civic + expense.ordinances + expense.neighbors;
  return { income, expense, net: income.total - expense.total, funds: 0, taxRates: { ...tax } };
}
// Lightweight traffic heatmap: a road's load tracks built-up activity around it.
export function computeTraffic(map: GameMap): void {
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const t = map[y][x];
      if (t.t !== 'road') { t.traffic = 0; continue; }
      let load = 0;
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const z = tileAt(map, x + dx, y + dy);
          if (z && isZone(z.t)) load += z.lvl;
        }
      t.traffic = clamp(load / 55, 0, 1);
    }
  applyTransitRelief(map);
}
export function simulateMonth(map: GameMap, tax: TaxRates, eff: OrdEffects = ZERO_EFFECTS, ordinanceCost = 0, nb: NeighborEffects = ZERO_NEIGHBOR): MonthResult {
  recomputePower(map, 1 + eff.powerBoost, nb.powerFlat);
  recomputeWater(map, 1 + eff.waterBoost, nb.waterFlat);
  computeServices(map, eff.valueDelta, 1 - eff.pollutionRelief);
  computeTraffic(map);
  const census = takeCensus(map);
  const demand = computeDemand(census, tax, eff);
  const waste = processWaste(map, eff.garbageReduce, nb.garbageFlat);
  developZones(map, demand, Math.random, waste.ok);
  const budget = computeBudget(map, census, tax, ordinanceCost, nb.monthly);
  return { census, demand, budget, waste, net: budget.net };
}
