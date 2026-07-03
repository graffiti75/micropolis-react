import { ELEV_MAX, ELEV_STEP, ORIGIN_Y, TH2, TW2 } from './constants';
import { elevLevel, type GameMap } from './grid';
import type { Camera, GridPoint } from './types';
export function isoX(gx: number, gy: number): number { return (gx - gy) * TW2; }
export function isoY(gx: number, gy: number): number { return (gx + gy) * TH2; }
export function screenToTile(sx: number, sy: number, cam: Camera, canvasWidth: number): GridPoint {
  const wx = (sx - canvasWidth / 2 - cam.x) / cam.z;
  const wy = (sy - ORIGIN_Y - cam.y) / cam.z;
  return {
    gx: Math.floor((wx / TW2 + wy / TH2) / 2),
    gy: Math.floor((wy / TH2 - wx / TW2) / 2),
  };
}
export function createCamera(): Camera { return { x: 0, y: 0, z: 1.4 }; }
export function focusTile(cam: Camera, gx: number, gy: number, canvasHeight: number): void {
  cam.x = -isoX(gx, gy) * cam.z;
  cam.y = -isoY(gx, gy) * cam.z + canvasHeight / 2 - ORIGIN_Y;
}
export function zoomCamera(cam: Camera, factor: number, canvasWidth: number, canvasHeight: number, at?: { x: number; y: number }): void {
  const old = cam.z;
  cam.z = Math.max(0.5, Math.min(3.5, cam.z * factor));
  const k = cam.z / old;
  const cx = at ? at.x : canvasWidth / 2;
  const cy = at ? at.y : canvasHeight / 2;
  cam.x = cx - canvasWidth / 2 - (cx - canvasWidth / 2 - cam.x) * k;
  cam.y = cy - ORIGIN_Y - (cy - ORIGIN_Y - cam.y) * k;
}

/** Elevation-aware tile picking: test raised diamonds front-to-back, fall back to flat. */
export function pickTile(map: GameMap, sx: number, sy: number, cam: Camera, canvasWidth: number): GridPoint {
  for (let lvl = ELEV_MAX; lvl >= 1; lvl--) {
    const p = screenToTile(sx, sy + lvl * ELEV_STEP * cam.z, cam, canvasWidth);
    const t = map[p.gy]?.[p.gx];
    if (t && elevLevel(t) === lvl) return p;
  }
  return screenToTile(sx, sy, cam, canvasWidth);
}
