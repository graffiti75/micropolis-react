import type { LandmarkId } from './types';

export interface LandmarkDef {
  id: LandmarkId;
  name: string;
  icon: string;
  cost: number;
  maint: number;
  /** Land-value prestige radius (tiles). */
  radius: number;
  blurb: string;
}

export const LANDMARKS: Record<LandmarkId, LandmarkDef> = {
  eiffel: { id: 'eiffel', name: 'Eiffel Tower', icon: '🗼', cost: 45000, maint: 40, radius: 9, blurb: 'Wrought-iron icon — prestige and land value for the whole district' },
};
export const LANDMARK_ORDER: LandmarkId[] = ['eiffel'];
