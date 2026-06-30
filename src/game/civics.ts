import type { CivicId } from './types';

// Service-coverage bit flags (stored per tile in Tile.services).
export const S_POLICE = 1;
export const S_FIRE = 2;
export const S_HEALTH = 4;
export const S_EDU = 8;

export interface CivicDef {
  id: CivicId;
  name: string;
  icon: string;
  year: number;
  cost: number;
  maint: number;
  /** Coverage radius in tiles. */
  radius: number;
  /** Service bit this building provides. */
  service: number;
  color: string;
  blurb: string;
}

export const CIVICS: Record<CivicId, CivicDef> = {
  police:   { id: 'police',   name: 'Police',   icon: '🚓', year: 1900, cost: 2000, maint: 80,  radius: 12, service: S_POLICE, color: '#3b5b8c', blurb: 'Cuts crime; lifts land value.' },
  fire:     { id: 'fire',     name: 'Fire Dept', icon: '🚒', year: 1900, cost: 2000, maint: 80,  radius: 12, service: S_FIRE,   color: '#a23b30', blurb: 'Fire protection nearby.' },
  school:   { id: 'school',   name: 'School',   icon: '🏫', year: 1900, cost: 2500, maint: 90,  radius: 10, service: S_EDU,    color: '#b58a44', blurb: 'Education coverage.' },
  hospital: { id: 'hospital', name: 'Hospital', icon: '🏥', year: 1920, cost: 4000, maint: 140, radius: 10, service: S_HEALTH, color: '#cfd8dc', blurb: 'Healthcare coverage.' },
};

export const CIVIC_ORDER: CivicId[] = ['police', 'fire', 'school', 'hospital'];
