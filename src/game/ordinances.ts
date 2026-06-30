import type { OrdinanceId } from './types';

// Aggregated, additive policy effects fed into the monthly simulation.
export interface OrdEffects {
  demandR: number; demandC: number; demandI: number;
  valueDelta: number;        // flat land-value change to every zone
  powerBoost: number;        // +fraction to plant capacity
  waterBoost: number;        // +fraction to pump capacity
  garbageReduce: number;     // fraction of garbage removed at source
  pollutionRelief: number;   // fraction the pollution land-value penalty is cut
}
export const ZERO_EFFECTS: OrdEffects = {
  demandR: 0, demandC: 0, demandI: 0, valueDelta: 0,
  powerBoost: 0, waterBoost: 0, garbageReduce: 0, pollutionRelief: 0,
};
export interface OrdinanceDef extends OrdEffects {
  id: OrdinanceId; name: string; icon: string; year: number; blurb: string;
  costBase: number; costPerPop: number; // monthly; negative = net income
}
export type OrdinanceState = Record<OrdinanceId, boolean>;

export const ORDINANCES: Record<OrdinanceId, OrdinanceDef> = {
  powerConservation: { id: 'powerConservation', name: 'Power Conservation', icon: '💡', year: 1973, blurb: 'Stretches power capacity +25%.', costBase: 0,    costPerPop: 0.02,  ...ZERO_EFFECTS, powerBoost: 0.25 },
  waterConservation: { id: 'waterConservation', name: 'Water Conservation', icon: '🚿', year: 1980, blurb: 'Stretches water capacity +25%.', costBase: 0,    costPerPop: 0.015, ...ZERO_EFFECTS, waterBoost: 0.25 },
  recyclingProgram:  { id: 'recyclingProgram',  name: 'Recycling Program',  icon: '♻️', year: 1970, blurb: 'Cuts city garbage 15%.',        costBase: 0,    costPerPop: 0.02,  ...ZERO_EFFECTS, garbageReduce: 0.15 },
  proBusiness:       { id: 'proBusiness',        name: 'Pro-Business',       icon: '💼', year: 1900, blurb: 'Boosts commercial & industrial demand.', costBase: 0, costPerPop: 0.05, ...ZERO_EFFECTS, demandC: 0.15, demandI: 0.15 },
  homeownerGrants:   { id: 'homeownerGrants',    name: 'Homeowner Grants',   icon: '🏠', year: 1900, blurb: 'Boosts residential demand.',  costBase: 0,    costPerPop: 0.05,  ...ZERO_EFFECTS, demandR: 0.20 },
  gambling:          { id: 'gambling',           name: 'Legalized Gambling', icon: '🎲', year: 1930, blurb: 'Raises revenue, but lowers land value.', costBase: -200, costPerPop: -0.06, ...ZERO_EFFECTS, valueDelta: -0.06, demandC: 0.05 },
  beautification:    { id: 'beautification',     name: 'Beautification',     icon: '🌷', year: 1950, blurb: 'Citywide parks lift land value.', costBase: 0,   costPerPop: 0.04,  ...ZERO_EFFECTS, valueDelta: 0.06 },
  cleanAir:          { id: 'cleanAir',           name: 'Clean Air Act',      icon: '🌬️', year: 1990, blurb: 'Industry pollutes far less.', costBase: 0,    costPerPop: 0.05,  ...ZERO_EFFECTS, pollutionRelief: 0.5 },
};
export const ORDINANCE_ORDER: OrdinanceId[] = ['proBusiness', 'homeownerGrants', 'beautification', 'recyclingProgram', 'powerConservation', 'waterConservation', 'cleanAir', 'gambling'];

export const defaultOrdinances = (): OrdinanceState =>
  Object.fromEntries(ORDINANCE_ORDER.map((id) => [id, false])) as OrdinanceState;

export function aggregateOrdinances(s: OrdinanceState): OrdEffects {
  const e: OrdEffects = { ...ZERO_EFFECTS };
  for (const id of ORDINANCE_ORDER) {
    if (!s[id]) continue;
    const d = ORDINANCES[id];
    e.demandR += d.demandR; e.demandC += d.demandC; e.demandI += d.demandI;
    e.valueDelta += d.valueDelta; e.powerBoost += d.powerBoost; e.waterBoost += d.waterBoost;
    e.garbageReduce += d.garbageReduce; e.pollutionRelief += d.pollutionRelief;
  }
  return e;
}
export function ordinanceMonthlyCost(s: OrdinanceState, pop: number): number {
  let c = 0;
  for (const id of ORDINANCE_ORDER) if (s[id]) c += ORDINANCES[id].costBase + ORDINANCES[id].costPerPop * pop;
  return Math.round(c);
}
