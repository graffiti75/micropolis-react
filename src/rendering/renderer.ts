import { isoX, isoY } from '../game/camera';
import { ELEV_STEP, N, ORIGIN_Y, PALETTE } from '../game/constants';
import { elevLevel, isZone, type GameMap } from '../game/grid';
import { PLANTS } from '../game/plants';
import { WASTEWORKS } from '../game/wasteworks';
import { CIVICS } from '../game/civics';
import { blit } from './sprites';
import type { Camera, GridPoint, Tile, ToolId, ViewLayer, ZoneType } from '../game/types';
import type { PlantDef } from '../game/plants';
import type { WasteDef } from '../game/wasteworks';
import type { CivicDef } from '../game/civics';

type Ctx = CanvasRenderingContext2D;
type Pt = [number, number];

function tileBase(gx: number, gy: number): [Pt, Pt, Pt, Pt] {
  return [
    [isoX(gx, gy), isoY(gx, gy)],
    [isoX(gx + 1, gy), isoY(gx + 1, gy)],
    [isoX(gx + 1, gy + 1), isoY(gx + 1, gy + 1)],
    [isoX(gx, gy + 1), isoY(gx, gy + 1)],
  ];
}
function poly(ctx: Ctx, pts: Pt[], fill: string | null, stroke?: string, lineWidth = 1): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
}
function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}
function drawPrism(ctx: Ctx, gx: number, gy: number, h: number, top: string, left: string, right: string, inset: number, zoom: number): void {
  const cx = isoX(gx + 0.5, gy + 0.5);
  const cy = isoY(gx + 0.5, gy + 0.5);
  const b = tileBase(gx, gy).map(([x, y]): Pt => [x + (cx - x) * inset, y + (cy - y) * inset]);
  const t = b.map(([x, y]): Pt => [x, y - h]);
  poly(ctx, [b[3], b[2], t[2], t[3]], left);
  poly(ctx, [b[1], b[2], t[2], t[1]], right);
  poly(ctx, t, top, 'rgba(0,0,0,.25)', 1 / zoom);
}
function drawPrismAt(ctx: Ctx, ox: number, oy: number, w: number, d: number, h: number, top: string, light: string, dark: string): void {
  const b: Pt[] = [
    [isoX(ox, oy), isoY(ox, oy)],
    [isoX(ox + w, oy), isoY(ox + w, oy)],
    [isoX(ox + w, oy + d), isoY(ox + w, oy + d)],
    [isoX(ox, oy + d), isoY(ox, oy + d)],
  ];
  const t = b.map(([x, y]): Pt => [x, y - h]);
  poly(ctx, [b[3], b[2], t[2], t[3]], dark);
  poly(ctx, [b[1], b[2], t[2], t[1]], light);
  poly(ctx, t, top, 'rgba(0,0,0,.3)');
}

function drawGround(ctx: Ctx, map: GameMap, tile: Tile, gx: number, gy: number, frame: number): void {
  const b = tileBase(gx, gy);
  const cx = isoX(gx + 0.5, gy + 0.5);
  const cy = isoY(gx + 0.5, gy + 0.5);
  if (tile.t === 'water') {
    // depth-graded color: abyssal blue in the deep, luminous teal at the shore
    const d = Math.max(0, Math.min(1, (tile.height - 0.025) / 0.06));
    const r = Math.round(20 + d * 47), g2 = Math.round(64 + d * 78), b2 = Math.round(112 + d * 86);
    poly(ctx, b, `rgb(${r},${g2},${b2})`);
    // rolling specular shimmer bands drifting across the surface
    const sh = Math.sin(frame / 34 + gx * 0.9 - gy * 0.6);
    if (sh > 0.55) {
      poly(ctx, b, `rgba(190,228,255,${(0.05 + (sh - 0.55) * 0.22).toFixed(3)})`);
    }
    if (((tile.noise + (frame >> 3)) & 63) === 0) { // fleeting sun glints
      const cx2 = isoX(gx + 0.35 + (tile.noise % 3) * 0.15, gy + 0.5);
      const cy2 = isoY(gx + 0.35 + (tile.noise % 3) * 0.15, gy + 0.5);
      ctx.fillStyle = 'rgba(235,248,255,0.85)';
      ctx.fillRect(cx2, cy2, 1.4, 0.9);
    }
    // surf: foam seam along every edge that meets land
    const EDGE: Array<[number, number, number, number]> = [[0, -1, 0, 1], [1, 0, 1, 2], [0, 1, 2, 3], [-1, 0, 3, 0]];
    for (const [dx, dy, i0, i1] of EDGE) {
      const q = map[gy + dy]?.[gx + dx];
      if (!q || q.t === 'water') continue;
      const a = b[i0], c2 = b[i1];
      ctx.strokeStyle = 'rgba(232,246,255,0.75)';
      ctx.lineWidth = 1.15;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c2[0], c2[1]); ctx.stroke();
      ctx.strokeStyle = 'rgba(150,206,235,0.4)'; // dissipating second wash
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(a[0] + (cx - a[0]) * 0.12, a[1] + (cy - a[1]) * 0.12);
      ctx.lineTo(c2[0] + (cx - c2[0]) * 0.12, c2[1] + (cy - c2[1]) * 0.12);
      ctx.stroke();
    }
    return;
  }
  const lv = elevLevel(tile);
  const grass = lv >= 45 ? '#e8edf2'                                  // snowcap
    : lv >= 38 ? shade('#8f8578', 0.92 + (lv - 38) * 0.016)           // bare rock
    : lv >= 30 ? shade('#7d8a5c', 0.9 + (lv - 30) * 0.014)            // alpine scrub
    : shade(PALETTE.grass[tile.noise % 3], 0.86 + (lv / 30) * 0.22);  // valley → highland grass
  if (tile.t === 'grass' || tile.t === 'tree') {
    poly(ctx, b, grass);
    if (tile.t === 'tree') {
      ctx.fillStyle = '#5a3d22';
      ctx.fillRect(cx - 1, cy - 7, 2, 6);
      ctx.fillStyle = tile.noise % 2 ? '#2e6b33' : '#357a3a';
      ctx.beginPath(); ctx.arc(cx, cy - 10, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.beginPath(); ctx.arc(cx - 1.5, cy - 11.5, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    return;
  }
  if (tile.t === 'wire') { poly(ctx, b, grass); return; }
  if (tile.t === 'road') { poly(ctx, b, '#3d3e44'); return; } // continuous asphalt ribbon
  if (tile.t === 'park') { poly(ctx, b, PALETTE.parkTop); return; }
  if (tile.t === 'plant') { poly(ctx, b, '#6a6a70'); return; }
  if (tile.t === 'waste') { poly(ctx, b, '#5a5247'); return; }
  if (tile.t === 'civic') { poly(ctx, b, PALETTE.concrete); return; }
  if (tile.t === 'pump') { poly(ctx, b, PALETTE.concrete); return; }
  if (tile.t === 'station') { poly(ctx, b, PALETTE.concrete); return; }
  if (tile.t === 'landmark') { poly(ctx, b, '#c9c2b2'); return; }
  if (isZone(tile.t)) {
    if (tile.lvl === 0) {
      const zc = PALETTE.zone[tile.t];
      poly(ctx, b, shade(zc, 0.55), zc);
    } else {
      poly(ctx, b, PALETTE.concrete);
    }
  }
}

function drawRoadMarkings(ctx: Ctx, map: GameMap, gx: number, gy: number, zoom: number): void {
  const b = tileBase(gx, gy);
  const cx = isoX(gx + 0.5, gy + 0.5);
  const cy = isoY(gx + 0.5, gy + 0.5);
  const isRoad = (dx: number, dy: number) => map[gy + dy]?.[gx + dx]?.t === 'road';
  // each tile edge is shared with one orthogonal neighbor
  const edges: Array<{ dx: number; dy: number; a: Pt; c: Pt }> = [
    { dx: 0, dy: -1, a: b[0], c: b[1] },
    { dx: 1, dy: 0, a: b[1], c: b[2] },
    { dx: 0, dy: 1, a: b[2], c: b[3] },
    { dx: -1, dy: 0, a: b[3], c: b[0] },
  ];
  // sidewalk strip + white edge line on every side not joined to another road
  for (const e of edges) {
    if (isRoad(e.dx, e.dy)) continue;
    const ax = e.a[0] + (cx - e.a[0]) * 0.24, ay = e.a[1] + (cy - e.a[1]) * 0.24;
    const bx2 = e.c[0] + (cx - e.c[0]) * 0.24, by2 = e.c[1] + (cy - e.c[1]) * 0.24;
    poly(ctx, [e.a, e.c, [bx2, by2], [ax, ay]], '#a6a6ae');
    ctx.strokeStyle = '#e6e6ec';
    ctx.lineWidth = 0.9 / zoom;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx2, by2); ctx.stroke();
  }
  // dashed yellow lane line running toward each connected road
  const conns = edges.filter((e) => isRoad(e.dx, e.dy));
  ctx.strokeStyle = '#e2c24a';
  ctx.lineWidth = 1 / zoom;
  ctx.setLineDash([2 / zoom, 2.5 / zoom]);
  if (conns.length === 0) {
    ctx.beginPath(); ctx.moveTo(cx - 3, cy); ctx.lineTo(cx + 3, cy); ctx.stroke();
  } else {
    for (const e of conns) {
      const ex = isoX(gx + 0.5 + e.dx * 0.5, gy + 0.5 + e.dy * 0.5);
      const ey = isoY(gx + 0.5 + e.dx * 0.5, gy + 0.5 + e.dy * 0.5);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
    }
  }
  ctx.setLineDash([]);
}
function drawWirePole(ctx: Ctx, map: GameMap, gx: number, gy: number, zoom: number): void {
  const cx = isoX(gx + 0.5, gy + 0.5);
  const cy = isoY(gx + 0.5, gy + 0.5);
  const H = 14;
  // sagging cables toward every powered neighbor
  const links = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const).filter(([dx, dy]) => {
    const q = map[gy + dy]?.[gx + dx];
    return q && (q.t === 'wire' || q.t === 'plant');
  });
  ctx.strokeStyle = '#26262c';
  ctx.lineWidth = 1.2 / zoom;
  for (const [dx, dy] of links) {
    const ex = isoX(gx + 0.5 + dx * 0.5, gy + 0.5 + dy * 0.5);
    const ey = isoY(gx + 0.5 + dx * 0.5, gy + 0.5 + dy * 0.5) - H;
    ctx.beginPath(); ctx.moveTo(cx, cy - H);
    ctx.quadraticCurveTo((cx + ex) / 2, (cy - H + ey) / 2 + 2.4, ex, ey);
    ctx.stroke();
  }
  // stout pole + double crossarm + insulators
  ctx.strokeStyle = '#4a3a26';
  ctx.lineWidth = 2.4 / zoom;
  ctx.beginPath(); ctx.moveTo(cx, cy + 1); ctx.lineTo(cx, cy - H); ctx.stroke();
  ctx.lineWidth = 1.6 / zoom;
  ctx.beginPath(); ctx.moveTo(cx - 5, cy - H + 2); ctx.lineTo(cx + 5, cy - H + 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 3.4, cy - H + 5); ctx.lineTo(cx + 3.4, cy - H + 5); ctx.stroke();
  ctx.fillStyle = '#c9d2da';
  for (const ix of [-5, 5]) { ctx.beginPath(); ctx.arc(cx + ix, cy - H + 1.4, 0.9, 0, Math.PI * 2); ctx.fill(); }
}
function drawPipe(ctx: Ctx, tile: Tile, map: GameMap, gx: number, gy: number, zoom: number): void {
  const cx = isoX(gx + 0.5, gy + 0.5);
  const cy = isoY(gx + 0.5, gy + 0.5);
  const isPipe = (dx: number, dy: number) => {
    const q = map[gy + dy]?.[gx + dx];
    return q?.under === 'pipe' || q?.t === 'pump';
  };
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
  const conns = DIRS.filter(([dx, dy]) => isPipe(dx, dy));
  const body = tile.watered ? '#2f9ecf' : '#54646e';
  const shadow = tile.watered ? '#175a7c' : '#333f47';
  const sheen = tile.watered ? 'rgba(214,242,255,0.6)' : 'rgba(200,210,218,0.35)';
  const targets = conns.length ? conns : ([[1, 0]] as unknown as typeof conns); // stub segment for orphans
  ctx.lineCap = 'round';
  // barrel: dark underside → body → sheen stripe = a cylinder with volume
  for (const [w, colr, oy2] of [[6.4, shadow, 0.8], [4.6, body, 0], [1.5, sheen, -1.3]] as const) {
    ctx.strokeStyle = colr;
    ctx.lineWidth = w / zoom;
    for (const [dx, dy] of targets) {
      const ex = isoX(gx + 0.5 + dx * 0.5, gy + 0.5 + dy * 0.5);
      const ey = isoY(gx + 0.5 + dx * 0.5, gy + 0.5 + dy * 0.5);
      ctx.beginPath(); ctx.moveTo(cx, cy + oy2); ctx.lineTo(ex, ey + oy2); ctx.stroke();
    }
  }
  ctx.lineCap = 'butt';
  // flanged joint at the hub (and at dead ends it reads as a capped stub)
  ctx.fillStyle = shadow;
  ctx.beginPath(); ctx.ellipse(cx, cy, 4.4, 3.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(cx, cy - 0.5, 3.4, 2.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = sheen; ctx.lineWidth = 0.8 / zoom;
  ctx.beginPath(); ctx.ellipse(cx, cy - 0.5, 3.4, 2.4, 0, 0, Math.PI * 2); ctx.stroke();
  if (tile.watered) { // water gleam in the bore
    ctx.fillStyle = 'rgba(220,245,255,0.85)';
    ctx.beginPath(); ctx.ellipse(cx - 0.8, cy - 1.1, 1, 0.7, 0, 0, Math.PI * 2); ctx.fill();
  }
}
function drawPump(ctx: Ctx, map: GameMap, tile: Tile, gx: number, gy: number): void {
  const wx = isoX(gx + 0.5, gy + 0.5);
  const wy = isoY(gx + 0.5, gy + 0.5);
  const wdir = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const).findIndex(([dx, dy]) => map[gy + dy]?.[gx + dx]?.t === 'water');
  blit(ctx, `pump:${wdir}:${tile.watered ? 1 : 0}`, wx, wy, 56, 76, 12, 15, (c) => paintPump(c, map, tile, gx, gy));
}
function paintPump(ctx: Ctx, map: GameMap, tile: Tile, gx: number, gy: number): void {
  const cx = isoX(gx + 0.5, gy + 0.5);
  const cy = isoY(gx + 0.5, gy + 0.5);
  // which side is the water on? aim the intake there
  const wdir = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const).find(([dx, dy]) => map[gy + dy]?.[gx + dx]?.t === 'water') ?? [1, 0];
  const wx = isoX(gx + 0.5 + wdir[0] * 0.72, gy + 0.5 + wdir[1] * 0.72);
  const wy = isoY(gx + 0.5 + wdir[0] * 0.72, gy + 0.5 + wdir[1] * 0.72);
  // pump house
  drawPrismAt(ctx, gx + 0.08, gy + 0.08, 0.84, 0.84, 10, '#7c8892', '#95a1ab', '#5a656e');
  // cylindrical pressure tank on the roof
  ctx.fillStyle = '#4f7f9c';
  ctx.fillRect(cx - 4.4, cy - 20, 8.8, 8);
  ctx.fillStyle = '#6fa4c0';
  ctx.beginPath(); ctx.ellipse(cx, cy - 20, 4.4, 1.9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(230,246,255,0.5)';
  ctx.fillRect(cx - 3.4, cy - 19, 1.4, 6.4); // tank sheen
  // intake pipe arcs from the house down into the water
  ctx.strokeStyle = '#3c545f';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy - 6);
  ctx.quadraticCurveTo((cx + wx) / 2, cy - 10, wx, wy - 1);
  ctx.stroke();
  ctx.strokeStyle = tile.watered ? '#59b7e2' : '#5f7680';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(cx, cy - 6);
  ctx.quadraticCurveTo((cx + wx) / 2, cy - 10, wx, wy - 1);
  ctx.stroke();
  ctx.lineCap = 'butt';
  // valve wheel on the front
  ctx.strokeStyle = '#c14b3a'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.arc(cx - 5.5, cy - 4, 2.2, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 7.7, cy - 4); ctx.lineTo(cx - 3.3, cy - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 5.5, cy - 6.2); ctx.lineTo(cx - 5.5, cy - 1.8); ctx.stroke();
  if (tile.watered) { // ripple at the intake mouth
    ctx.strokeStyle = 'rgba(220,245,255,0.7)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.ellipse(wx, wy, 3, 1.3, 0, 0, Math.PI * 2); ctx.stroke();
  }
}
function drawEiffel(ctx: Ctx, ox: number, oy: number): void {
  const wx = isoX(ox + 1, oy + 1);
  const wy = isoY(ox + 1, oy + 1);
  blit(ctx, 'lm:eiffel', wx, wy, 84, 124, 14, 28, (c) => paintEiffel(c, ox, oy));
}
function paintEiffel(ctx: Ctx, ox: number, oy: number): void {
  const cx = isoX(ox + 1, oy + 1);
  const base = isoY(ox + 1, oy + 1);
  drawPrismAt(ctx, ox, oy, 2, 2, 3, '#c9c2b2', '#ddd6c6', '#a39c8c'); // plaza
  const iron = '#6e5638', ironHi = '#8a6c46';
  const top = base - 46;
  ctx.lineCap = 'round';
  for (const [sx2, w] of [[-11, 2.2], [11, 2.2], [-5.5, 1.4], [5.5, 1.4]] as const) {
    ctx.strokeStyle = w > 2 ? iron : ironHi;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(cx + sx2, base - 2);
    ctx.quadraticCurveTo(cx + sx2 * 0.55, base - 22, cx + sx2 * 0.16, top + 14);
    ctx.stroke();
  }
  ctx.strokeStyle = ironHi; ctx.lineWidth = 0.7;
  for (let l = 0; l < 3; l++) {
    const yy = base - 5 - l * 5;
    const span = 10 - l * 2.4;
    ctx.beginPath(); ctx.moveTo(cx - span, yy); ctx.lineTo(cx + span, yy - 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + span, yy); ctx.lineTo(cx - span, yy - 4); ctx.stroke();
  }
  ctx.fillStyle = iron;
  ctx.fillRect(cx - 9.5, base - 19, 19, 2);   // first deck
  ctx.fillRect(cx - 5.5, base - 30, 11, 1.7); // second deck
  ctx.strokeStyle = iron; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - 1.6, base - 30); ctx.lineTo(cx, top); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + 1.6, base - 30); ctx.lineTo(cx, top); ctx.stroke();
  ctx.fillRect(cx - 2.6, top + 3.5, 5.2, 1.4); // summit platform
  ctx.strokeStyle = ironHi; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx, top - 5); ctx.stroke(); // antenna
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#ffe9a0';
  ctx.beginPath(); ctx.arc(cx, top - 5.5, 1.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,233,160,0.25)';
  ctx.beginPath(); ctx.arc(cx, top - 5.5, 2.6, 0, Math.PI * 2); ctx.fill();
}
function drawStation(ctx: Ctx, gx: number, gy: number): void {
  const wx = isoX(gx + 0.5, gy + 0.5);
  const wy = isoY(gx + 0.5, gy + 0.5);
  blit(ctx, 'station', wx, wy, 50, 62, 12, 14, (c) => paintStation(c, gx, gy));
}
function paintStation(ctx: Ctx, gx: number, gy: number): void {
  drawPrismAt(ctx, gx, gy, 1, 1, 9, '#c07038', '#d8854a', '#8a4f26');
  const cx = isoX(gx + 0.5, gy + 0.5);
  const cy = isoY(gx + 0.5, gy + 0.5) - 9;
  ctx.fillStyle = '#fff2e0';
  ctx.beginPath(); ctx.arc(cx, cy - 1, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a4f26'; ctx.font = 'bold 5px monospace'; ctx.textAlign = 'center';
  ctx.fillText('M', cx, cy + 0.8); ctx.textAlign = 'left';
}
function drawParkProps(ctx: Ctx, gx: number, gy: number): void {
  const cx = isoX(gx + 0.5, gy + 0.5);
  const cy = isoY(gx + 0.5, gy + 0.5);
  // winding gravel path corner-to-corner
  ctx.strokeStyle = '#cdbf98';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 10, cy + 3); ctx.quadraticCurveTo(cx, cy - 2, cx + 10, cy + 2); ctx.stroke();
  ctx.lineCap = 'butt';
  // shade trees
  for (const [tx, ty, r] of [[-6, -5, 3.4], [6, -3, 2.8]] as const) {
    ctx.fillStyle = '#5a3d22'; ctx.fillRect(cx + tx - 0.7, cy + ty + 1, 1.4, 4);
    ctx.fillStyle = '#2e6b33';
    ctx.beginPath(); ctx.arc(cx + tx, cy + ty, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.beginPath(); ctx.arc(cx + tx - 1, cy + ty - 1, r * 0.4, 0, Math.PI * 2); ctx.fill();
  }
  // flowerbeds
  for (const [fx, fy, col] of [[-2, 4, '#e06a9a'], [1, 5, '#e2c24a'], [4, 4, '#d05a4a']] as const) {
    ctx.fillStyle = col; ctx.fillRect(cx + fx, cy + fy, 1.4, 1.4);
  }
  // bench
  ctx.fillStyle = '#8a6a42'; ctx.fillRect(cx - 3, cy - 1, 6, 1.4);
  ctx.fillRect(cx - 3, cy + 0.6, 1, 1.6); ctx.fillRect(cx + 2, cy + 0.6, 1, 1.6);
}
function drawZoneBuilding(ctx: Ctx, tile: Tile, gx: number, gy: number, zoom: number, frame: number): void {
  const cx = isoX(gx + 0.5, gy + 0.5);
  const cy = isoY(gx + 0.5, gy + 0.5);
  const fb = (frame >> 4) % 2; // badge-flash phase baked as two sprite variants
  const key = tile.lvl === 0
    ? `z0:${tile.t}`
    : `z:${tile.t}:${tile.density ?? 1}:${tile.lvl}:${tile.powered ? 1 : 0}:${tile.watered ? 1 : 0}:${tile.noise % 5}:${tile.abandoned ? 1 : 0}:${fb}`;
  blit(ctx, key, cx, cy, 54, 92, 14, 19, (c) => paintZoneTile(c, tile, gx, gy, 1, fb ? 16 : 0));
  // pedestrians strolling the frontage on lively blocks (animated, so never baked)
  if (zoom >= 0.85 && tile.powered && !tile.abandoned && tile.lvl >= 1) {
    const walkers = tile.lvl >= 3 ? 2 : 1;
    for (let w = 0; w < walkers; w++) {
      const u = ((frame * 0.0035 * (w ? -1 : 1)) + tile.noise * 0.173 + w * 0.5) % 1;
      const uu = u < 0 ? u + 1 : u;
      const px = cx - 10 + uu * 20;
      const py = cy + 6 + Math.sin(uu * Math.PI) * 1.2;
      ctx.fillStyle = ['#d8b06a', '#b04a3a', '#4a6fb0', '#3a3a40'][(tile.noise + w) % 4];
      ctx.fillRect(px, py - 2.2, 1.2, 2.2);
      ctx.fillStyle = '#e8c9a0';
      ctx.fillRect(px, py - 3.2, 1.2, 1);
    }
  }
}
function paintZoneTile(ctx: Ctx, tile: Tile, gx: number, gy: number, zoom: number, frame: number): void {
  const zone = tile.t as ZoneType;
  const cx = isoX(gx + 0.5, gy + 0.5);
  const cy = isoY(gx + 0.5, gy + 0.5);
  if (tile.lvl === 0) {
    ctx.fillStyle = PALETTE.zone[zone];
    ctx.font = 'bold 7px Verdana';
    ctx.textAlign = 'center';
    ctx.fillText(zone, cx, cy + 2);
    ctx.textAlign = 'left';
  } else {
    const dens = tile.density ?? 1;
    const h = 4 + tile.lvl * (4 + dens * 2) + (tile.noise % 5);
    if (tile.abandoned) {
      // boarded-up husk: gray walls, dead windows, planks over the door
      drawPrism(ctx, gx, gy, h, '#5c5c58', '#454542', '#6e6e68', 0.18, zoom);
      ctx.fillStyle = 'rgba(22,22,26,.92)';
      for (let r = 0; r < tile.lvl; r++) {
        ctx.fillRect(cx - 5, cy - 5 - r * 6, 2, 2.5);
        ctx.fillRect(cx + 3, cy - 5 - r * 6, 2, 2.5);
      }
      ctx.strokeStyle = '#a8946a'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(cx - 4, cy + 4); ctx.lineTo(cx + 4, cy - 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - 4, cy - 1); ctx.lineTo(cx + 4, cy + 4); ctx.stroke();
      return; // no power/water badges on a dead building
    }
    drawPrism(ctx, gx, gy, h, PALETTE.roof[zone], PALETTE.wallDark[zone], PALETTE.wallLight[zone], dens === 3 ? 0.24 : 0.18, zoom);
    const cols = dens === 3 ? 3 : 2; // denser towers show more window bays
    ctx.fillStyle = tile.powered ? 'rgba(255,235,150,.85)' : 'rgba(40,40,50,.8)';
    for (let r = 0; r < tile.lvl; r++)
      for (let c2 = 0; c2 < cols; c2++)
        ctx.fillRect(cx - 5 + c2 * (8 / (cols - 1)), cy - 5 - r * 6, 2, 2.5);
    if (dens === 3 && tile.lvl >= 5) { // dense-tier rooftop crown
      ctx.fillStyle = shade(PALETTE.roof[zone], 1.3);
      ctx.fillRect(cx - 1.4, cy - h - 8, 2.8, 8);
      ctx.fillStyle = '#ff5a4a';
      ctx.beginPath(); ctx.arc(cx, cy - h - 9, 0.9, 0, Math.PI * 2); ctx.fill();
    }
    if (zone === 'I' && tile.lvl >= 2) {
      ctx.fillStyle = '#666';
      ctx.fillRect(cx + 4, cy - h - 9, 2.5, 9);
    }
  }
  if (!tile.powered && (frame >> 4) % 2 === 0) {
    ctx.fillStyle = '#ffd400';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('⚡', cx, cy - 14);
    ctx.textAlign = 'left';
  } else if (tile.powered && !tile.watered && tile.lvl >= 2 && (frame >> 4) % 2 === 0) {
    ctx.fillStyle = '#5ad0ff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('💧', cx, cy - 14);
    ctx.textAlign = 'left';
  }
}
function drawPlant(ctx: Ctx, def: PlantDef, ox: number, oy: number): void {
  const wx = isoX(ox + 1, oy + 1);
  const wy = isoY(ox + 1, oy + 1);
  blit(ctx, `plant:${def.id}`, wx, wy, 76, 100, 14, 26, (c) => paintPlant(c, def, ox, oy));
}
function paintPlant(ctx: Ctx, def: PlantDef, ox: number, oy: number): void {
  const cx = isoX(ox + 1, oy + 1);
  const cy = isoY(ox + 1, oy + 1);
  drawPrismAt(ctx, ox, oy, 2, 2, 7, '#83858c', '#9b9da4', '#5f6167'); // concrete pad
  const id = def.id;
  if (id === 'coal' || id === 'gas') {
    const wall = id === 'coal' ? '#4d4f58' : '#6f8590';
    drawPrismAt(ctx, ox + 0.15, oy + 0.35, 1.25, 1.5, 18, shade(wall, 1.15), shade(wall, 1.3), shade(wall, 0.6));
    const stacks = id === 'coal' ? [6, 12] : [9];
    for (const sx of stacks) {
      ctx.fillStyle = '#7c7f88';
      ctx.fillRect(cx + sx - 2, cy - 42, 4, 24);
      ctx.fillStyle = '#c14b3a';
      ctx.fillRect(cx + sx - 2, cy - 42, 4, 3);
      ctx.fillStyle = 'rgba(220,220,225,0.5)';
      ctx.beginPath(); ctx.arc(cx + sx + 1, cy - 46, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + sx + 4, cy - 50, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,220,120,0.8)';
    ctx.fillRect(cx - 10, cy - 16, 2, 2); ctx.fillRect(cx - 6, cy - 16, 2, 2);
  } else if (id === 'oil') {
    for (const [tx, ty] of [[-8, -4], [2, 0]] as const) {
      ctx.fillStyle = '#b3ac9c';
      ctx.fillRect(cx + tx, cy + ty - 16, 11, 13);
      ctx.fillStyle = '#c8c1b0';
      ctx.beginPath(); ctx.ellipse(cx + tx + 5.5, cy + ty - 16, 5.5, 2.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a8474'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(cx + tx, cy + ty - 9); ctx.lineTo(cx + tx + 11, cy + ty - 9); ctx.stroke();
    }
    ctx.strokeStyle = '#5a5a60'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(cx - 3, cy - 8); ctx.lineTo(cx + 4, cy - 8); ctx.stroke();
  } else if (id === 'nuclear') {
    ctx.fillStyle = '#d8dbe0';
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 2); ctx.bezierCurveTo(cx - 5, cy - 16, cx - 5, cy - 20, cx - 7, cy - 28);
    ctx.lineTo(cx + 1, cy - 28); ctx.bezierCurveTo(cx - 1, cy - 20, cx - 1, cy - 16, cx + 4, cy - 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b9bec6';
    ctx.beginPath(); ctx.ellipse(cx - 3, cy - 28, 4, 1.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(240,244,248,0.7)';
    ctx.beginPath(); ctx.arc(cx - 2, cy - 33, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 2, cy - 37, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9aa2ac';
    ctx.beginPath(); ctx.arc(cx + 9, cy - 6, 5, Math.PI, 0); ctx.fill();
  } else if (id === 'wind') {
    const masts = [[-9, 2, 12], [1, -3, 15], [8, 4, 11]] as const;
    for (let i = 0; i < masts.length; i++) {
      const [mx, my, mh] = masts[i];
      ctx.strokeStyle = '#e6e8ec'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx + mx, cy + my); ctx.lineTo(cx + mx, cy + my - mh); ctx.stroke();
      ctx.lineWidth = 1.2;
      for (let bIdx = 0; bIdx < 3; bIdx++) {
        const a = i * 0.8 + (bIdx * Math.PI * 2) / 3;
        ctx.beginPath(); ctx.moveTo(cx + mx, cy + my - mh);
        ctx.lineTo(cx + mx + Math.cos(a) * 6, cy + my - mh + Math.sin(a) * 6); ctx.stroke();
      }
    }
  } else if (id === 'solar') {
    for (const [px, py] of [[-11, -6], [-1, -1], [-6, 3], [4, -6]] as const) {
      ctx.fillStyle = '#274574';
      ctx.beginPath();
      ctx.moveTo(cx + px, cy + py); ctx.lineTo(cx + px + 9, cy + py - 4);
      ctx.lineTo(cx + px + 11, cy + py); ctx.lineTo(cx + px + 2, cy + py + 4);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7ea6e0'; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(cx + px + 3, cy + py - 1); ctx.lineTo(cx + px + 8, cy + py + 1); ctx.stroke();
    }
  } else if (id === 'microwave') {
    drawPrismAt(ctx, ox + 0.5, oy + 0.6, 1, 1, 8, '#8d9096', '#a6a9b0', '#66686e');
    ctx.strokeStyle = '#c6cbd2'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(cx, cy - 8); ctx.lineTo(cx, cy - 20); ctx.stroke();
    ctx.fillStyle = '#dde2e8';
    ctx.beginPath(); ctx.ellipse(cx + 3, cy - 24, 7, 4.5, -0.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d9483b';
    ctx.beginPath(); ctx.arc(cx + 6, cy - 27, 1.1, 0, Math.PI * 2); ctx.fill();
  } else { // fusion
    drawPrismAt(ctx, ox + 0.3, oy + 0.3, 1.4, 1.4, 10, '#3a3f4a', '#4a505c', '#262a32');
    ctx.strokeStyle = 'rgba(90,208,255,0.85)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(cx, cy - 16, 8, 3.4, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(150,230,255,0.5)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(cx, cy - 16, 8, 3.4, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#dff6ff';
    ctx.beginPath(); ctx.arc(cx, cy - 16, 1.4, 0, Math.PI * 2); ctx.fill();
  }
}
function drawWaste(ctx: Ctx, def: WasteDef, tile: Tile, ox: number, oy: number): void {
  const wx = isoX(ox + 1, oy + 1);
  const wy = isoY(ox + 1, oy + 1);
  const q = Math.min(10, Math.floor(tile.lvl / 10)); // landfill fill, quantized to 11 sprite states
  blit(ctx, `waste:${def.id}:${def.id === 'landfill' ? q : 0}`, wx, wy, 76, 92, 14, 26, (c) => paintWaste(c, def, tile, ox, oy));
}
function paintWaste(ctx: Ctx, def: WasteDef, tile: Tile, ox: number, oy: number): void {
  const cx = isoX(ox + 1, oy + 1);
  const cy = isoY(ox + 1, oy + 1);
  if (def.id === 'landfill') {
    const fill = tile.lvl / 100;
    const h = 5 + fill * 11;
    // graded earth pad
    ctx.fillStyle = '#8a7a58';
    ctx.beginPath(); ctx.ellipse(cx, cy + 2, 13.5, 5.6, 0, 0, Math.PI * 2); ctx.fill();
    // smooth terraced refuse cell (gradient dome, no confetti)
    const dome = ctx.createLinearGradient(cx, cy - h - 4, cx, cy + 3);
    dome.addColorStop(0, '#8d7c52');
    dome.addColorStop(0.55, '#6f6042');
    dome.addColorStop(1, '#57492f');
    ctx.fillStyle = dome;
    ctx.beginPath(); ctx.ellipse(cx - 2, cy - h * 0.35, 10, h * 0.72, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.ellipse(cx - 2, cy - h * 0.35, 7, h * 0.5, 0, Math.PI * 1.05, Math.PI * 1.7); ctx.stroke(); // terrace line
    // gray-green daily-cover tarp on the working face
    ctx.fillStyle = '#7a836c';
    ctx.beginPath();
    ctx.moveTo(cx + 1, cy - h * 0.62); ctx.lineTo(cx + 7.5, cy - h * 0.28);
    ctx.lineTo(cx + 5.5, cy + 0.5); ctx.lineTo(cx - 1, cy - h * 0.2);
    ctx.closePath(); ctx.fill();
    // perimeter fence, one clean run
    ctx.strokeStyle = '#9a8c6a'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(cx - 13, cy + 5.6); ctx.lineTo(cx + 13, cy + 5.6); ctx.stroke();
    for (let f = -4; f <= 4; f++) { ctx.beginPath(); ctx.moveTo(cx + f * 3.2, cy + 6.6); ctx.lineTo(cx + f * 3.2, cy + 4); ctx.stroke(); }
    // compactor dozer with blade
    ctx.fillStyle = '#d8a832'; ctx.fillRect(cx + 6.5, cy - 2.6, 4.6, 2.8);
    ctx.fillStyle = '#b8891f'; ctx.fillRect(cx + 10.6, cy - 3.2, 1.1, 3.8); // blade
    ctx.fillStyle = '#33322e'; ctx.fillRect(cx + 6, cy + 0.2, 5.6, 1.5); // tracks
    if (tile.lvl >= 100) {
      ctx.fillStyle = '#e2c24a'; ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center';
      ctx.fillText('FULL', cx, cy - h - 4); ctx.textAlign = 'left';
    }
  } else if (def.id === 'incinerator') {
    drawPrismAt(ctx, ox + 0.15, oy + 0.3, 1.4, 1.5, 15, '#8a5a48', '#a06a55', '#5f3d31');
    ctx.fillStyle = '#7c7f88'; ctx.fillRect(cx + 5, cy - 38, 4.5, 24);
    ctx.fillStyle = '#3a3d44'; ctx.fillRect(cx + 5, cy - 17, 4.5, 3);
    ctx.fillStyle = 'rgba(210,210,215,0.5)';
    ctx.beginPath(); ctx.arc(cx + 8, cy - 42, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 11, cy - 46, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9a3c'; ctx.fillRect(cx - 8, cy - 7, 4, 4); // furnace glow
  } else {
    drawPrismAt(ctx, ox + 0.15, oy + 0.3, 1.6, 1.5, 12, '#7aa06a', '#8fb57e', '#567a4a');
    ctx.strokeStyle = '#eef6ea'; ctx.lineWidth = 1.5;
    const r = 4.2, cyy = cy - 14;
    for (let a = 0; a < 3; a++) {
      const a0 = a * (Math.PI * 2 / 3) - Math.PI / 2, a1 = a0 + 1.6;
      ctx.beginPath(); ctx.arc(cx, cyy, r, a0, a1); ctx.stroke();
      const tx = cx + Math.cos(a1) * r, ty = cyy + Math.sin(a1) * r;
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.lineTo(tx + Math.cos(a1 + 2.6) * 2.4, ty + Math.sin(a1 + 2.6) * 2.4);
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + Math.cos(a1 - 2.6) * 2.4, ty + Math.sin(a1 - 2.6) * 2.4);
      ctx.stroke();
    }
  }
}
function winRow(ctx: Ctx, x: number, y: number, cols: number, lit: boolean): void {
  ctx.fillStyle = lit ? 'rgba(255,238,170,.9)' : 'rgba(45,50,62,.9)';
  for (let i = 0; i < cols; i++) ctx.fillRect(x + i * 4.2, y, 2.4, 2.8);
}
function drawCivic(ctx: Ctx, def: CivicDef, tile: Tile, ox: number, oy: number): void {
  const wx = isoX(ox + 1, oy + 1);
  const wy = isoY(ox + 1, oy + 1);
  blit(ctx, `civ:${def.id}:${tile.powered ? 1 : 0}`, wx, wy, 78, 106, 16, 26, (c) => paintCivic(c, def, tile, ox, oy));
  if (!tile.powered && Math.floor(Date.now() / 250) % 2 === 0) {
    ctx.fillStyle = '#ffd400';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('⚡', wx, wy - 34);
    ctx.textAlign = 'left';
  }
}
function paintCivic(ctx: Ctx, def: CivicDef, tile: Tile, ox: number, oy: number): void {
  const cx = isoX(ox + 1, oy + 1);
  const cy = isoY(ox + 1, oy + 1);
  const lit = tile.powered;
  if (def.id === 'police') {
    // two-storey stone precinct
    drawPrismAt(ctx, ox + 0.1, oy + 0.15, 1.6, 1.4, 19, '#b9b4a8', '#d0ccc0', '#8d887c');
    // blue cornice band along the roofline
    ctx.fillStyle = '#2f4d86';
    ctx.beginPath(); ctx.ellipse(cx - 1, cy - 19.5, 12.5, 5.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d0ccc0';
    ctx.beginPath(); ctx.ellipse(cx - 1, cy - 21, 11.6, 4.6, 0, 0, Math.PI * 2); ctx.fill();
    // columned entrance portico with steps
    ctx.fillStyle = '#c6c1b4'; ctx.fillRect(cx - 4.6, cy - 8, 9.2, 9);
    ctx.fillStyle = '#e6e2d6';
    ctx.fillRect(cx - 4.2, cy - 8, 1.5, 8); ctx.fillRect(cx + 2.7, cy - 8, 1.5, 8); // columns
    ctx.fillRect(cx - 5.2, cy - 9.4, 10.4, 1.8); // pediment
    ctx.fillStyle = '#31404e'; ctx.fillRect(cx - 1.7, cy - 5, 3.4, 6); // door
    ctx.fillStyle = '#d8d4c8';
    ctx.fillRect(cx - 5.8, cy + 1.6, 11.6, 1.2); ctx.fillRect(cx - 6.6, cy + 3, 13.2, 1.2); // steps
    winRow(ctx, cx - 11, cy - 16, 3, lit); winRow(ctx, cx + 3, cy - 16, 3, lit);
    winRow(ctx, cx - 11, cy - 11, 3, lit); winRow(ctx, cx + 3, cy - 11, 3, lit);
    ctx.fillStyle = '#ffd34a'; // gold shield above the door
    ctx.beginPath();
    ctx.moveTo(cx, cy - 13.6); ctx.lineTo(cx + 2.2, cy - 12.4); ctx.lineTo(cx + 1.6, cy - 9.8);
    ctx.lineTo(cx, cy - 8.8); ctx.lineTo(cx - 1.6, cy - 9.8); ctx.lineTo(cx - 2.2, cy - 12.4);
    ctx.closePath(); ctx.fill();
    // black-and-white patrol car parked out front
    const carX = cx + 9, carY = cy + 4;
    ctx.fillStyle = '#f2f2f4'; ctx.fillRect(carX - 4, carY - 2.4, 8, 2.6);
    ctx.fillStyle = '#1e1e22'; ctx.fillRect(carX - 4, carY - 2.4, 2.4, 2.6); ctx.fillRect(carX + 1.6, carY - 2.4, 2.4, 2.6);
    ctx.fillStyle = '#9fc4de'; ctx.fillRect(carX - 1.4, carY - 3.4, 2.8, 1.2); // cabin glass
    ctx.fillStyle = '#d9483b'; ctx.fillRect(carX - 0.9, carY - 4.2, 0.9, 0.8);
    ctx.fillStyle = '#3a6fd8'; ctx.fillRect(carX, carY - 4.2, 0.9, 0.8); // lightbar
    ctx.fillStyle = '#111'; 
    ctx.beginPath(); ctx.arc(carX - 2.6, carY + 0.4, 0.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(carX + 2.6, carY + 0.4, 0.8, 0, Math.PI * 2); ctx.fill();
  } else if (def.id === 'fire') {
    // low wide apparatus hall in brick, flat roof with parapet
    drawPrismAt(ctx, ox + 0.05, oy + 0.35, 1.95, 1.35, 12, '#9e4034', '#b45044', '#722d24');
    // three white roll-up bay doors dominate the front
    ctx.fillStyle = '#ece6d8';
    for (const bx of [-11, -3.4, 4.2]) ctx.fillRect(cx + bx, cy - 5.5, 6.4, 9.4);
    ctx.strokeStyle = '#bab2a0'; ctx.lineWidth = 0.7;
    for (const bx of [-11, -3.4, 4.2]) for (let l = 1; l <= 4; l++) {
      ctx.beginPath(); ctx.moveTo(cx + bx, cy - 5.5 + l * 1.9); ctx.lineTo(cx + bx + 6.4, cy - 5.5 + l * 1.9); ctx.stroke();
    }
    ctx.fillStyle = '#7a2f26'; ctx.fillRect(cx - 12.4, cy - 13.6, 24.8, 1.6); // parapet
    ctx.fillStyle = '#e8e2d4'; ctx.fillRect(cx - 6, cy - 12.2, 12, 2.2); // white fascia band
    // hose-drying tower with red beacon
    drawPrismAt(ctx, ox + 1.5, oy + 0.12, 0.42, 0.42, 27, '#8a382c', '#9e463a', '#61251e');
    ctx.fillStyle = '#ece6d8'; ctx.fillRect(cx + 9.6, cy - 29.5, 4.6, 1.4);
    ctx.fillStyle = '#ff5a4a';
    ctx.beginPath(); ctx.arc(cx + 11.9, cy - 31.6, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,90,74,0.25)';
    ctx.beginPath(); ctx.arc(cx + 11.9, cy - 31.6, 3, 0, Math.PI * 2); ctx.fill(); // beacon glow
  } else if (def.id === 'school') {
    // low classroom wing across the back, gymnasium block at the side
    drawPrismAt(ctx, ox + 0.05, oy + 0.05, 1.9, 0.85, 11, '#d9c9a1', '#eadcb8', '#a4956f');
    drawPrismAt(ctx, ox + 1.25, oy + 0.95, 0.7, 0.85, 15, '#c0793f', '#d68d4e', '#8c5527'); // brick gym
    winRow(ctx, cx - 12, cy - 12, 4, lit); winRow(ctx, cx - 12, cy - 8.4, 4, lit); // classroom glazing
    ctx.fillStyle = '#5f4a30'; ctx.fillRect(cx - 2, cy - 8, 3.2, 5); // entrance
    // fenced schoolyard with a painted court
    ctx.fillStyle = '#8fae6d';
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy + 3); ctx.lineTo(cx - 2, cy - 1.5); ctx.lineTo(cx + 6, cy + 2.5); ctx.lineTo(cx - 4, cy + 7);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.ellipse(cx - 3, cy + 2.6, 3.4, 1.6, 0, 0, Math.PI * 2); ctx.stroke(); // court circle
    ctx.beginPath(); ctx.moveTo(cx - 9.5, cy + 2); ctx.lineTo(cx + 3.5, cy + 3.4); ctx.stroke(); // mid line
    // flag pole
    ctx.strokeStyle = '#e6e8ec'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx + 9, cy - 3); ctx.lineTo(cx + 9, cy - 17); ctx.stroke();
    ctx.fillStyle = '#d9483b'; ctx.fillRect(cx + 9, cy - 17, 4.6, 2.8);
    // the yellow school bus — instant recognition
    const busX = cx - 9, busY = cy + 8.4;
    ctx.fillStyle = '#e8b53a'; ctx.fillRect(busX - 4.6, busY - 3, 9.2, 3.2);
    ctx.fillStyle = '#9fc4de';
    for (const wx2 of [-3.6, -1.6, 0.4, 2.4]) ctx.fillRect(busX + wx2, busY - 2.4, 1.4, 1.2);
    ctx.fillStyle = '#3a3a3a'; ctx.fillRect(busX - 4.6, busY - 0.4, 9.2, 0.6);
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.arc(busX - 2.8, busY + 0.6, 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(busX + 2.8, busY + 0.6, 0.9, 0, Math.PI * 2); ctx.fill();
  } else { // hospital — stepped medical campus, not a box
    drawPrismAt(ctx, ox + 0.08, oy + 0.5, 1.15, 1.35, 24, '#e8ecf0', '#f8fafc', '#b4bec8'); // patient tower
    drawPrismAt(ctx, ox + 1.15, oy + 0.35, 0.75, 1.5, 13, '#dde3e9', '#eef2f6', '#a8b2bc');  // clinic wing (setback)
    drawPrismAt(ctx, ox + 0.35, oy + 1.55, 1.1, 0.42, 7, '#cfd7de', '#e2e8ee', '#98a2ac');   // entrance pavilion
    // curtain-wall glazing with mullions on the tower
    ctx.fillStyle = '#8fc0e2';
    for (const gy2 of [-24, -18.6, -13.2, -7.8]) ctx.fillRect(cx - 11.5, cy + gy2, 10.5, 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.6;
    for (const gy2 of [-24, -18.6, -13.2, -7.8])
      for (let mx = 1; mx <= 3; mx++) {
        ctx.beginPath(); ctx.moveTo(cx - 11.5 + mx * 2.6, cy + gy2); ctx.lineTo(cx - 11.5 + mx * 2.6, cy + gy2 + 3); ctx.stroke();
      }
    // wing ribbon windows
    ctx.fillStyle = '#a8cbe4';
    ctx.fillRect(cx + 2.5, cy - 12.5, 9.5, 2.2); ctx.fillRect(cx + 2.5, cy - 8.5, 9.5, 2.2);
    // rooftop plant: AC units, fans, vent stack
    ctx.fillStyle = '#b6bec6'; ctx.fillRect(cx - 9.5, cy - 30.2, 4.6, 3);
    ctx.fillStyle = '#9aa4ae'; ctx.fillRect(cx - 3.8, cy - 29.4, 3.4, 2.2);
    ctx.strokeStyle = '#7c868f'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.arc(cx - 7.2, cy - 28.7, 1, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#8a949e'; ctx.fillRect(cx - 0.4, cy - 32.4, 1.4, 4.4);
    // rooftop cross sign, entrance canopy + EMERGENCY strip, ambulance
    ctx.fillStyle = '#d9483b';
    ctx.fillRect(cx - 8.2, cy - 34.6, 7, 1.9); ctx.fillRect(cx - 5.6, cy - 37.2, 1.9, 7);
    ctx.fillStyle = '#f4f7fa'; ctx.fillRect(cx - 3.5, cy + 2.6, 9.4, 1.6); // canopy
    ctx.fillStyle = '#d9483b'; ctx.fillRect(cx - 3.5, cy + 4.2, 9.4, 1);   // red strip
    const ax2 = cx + 10.5, ay2 = cy + 5.5;
    ctx.fillStyle = '#f4f4f6'; ctx.fillRect(ax2 - 3.6, ay2 - 2.6, 7.2, 2.8);
    ctx.fillStyle = '#d9483b'; ctx.fillRect(ax2 - 0.6, ay2 - 2.1, 1.4, 1.2);
    ctx.fillStyle = '#9fc4de'; ctx.fillRect(ax2 - 3.2, ay2 - 3.4, 2.2, 1);
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.arc(ax2 - 2.2, ay2 + 0.6, 0.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ax2 + 2.2, ay2 + 0.6, 0.8, 0, Math.PI * 2); ctx.fill();
  }
}

// ---- Data-view overlays -------------------------------------------------
function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function gradient(stops: Array<[number, string]>, t: number): string {
  t = Math.max(0, Math.min(1, t));
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [p0, c0] = stops[i - 1], [p1, c1] = stops[i];
      const k = (t - p0) / (p1 - p0 || 1);
      const A = hexToRgb(c0), B = hexToRgb(c1);
      return `rgb(${Math.round(A[0] + (B[0] - A[0]) * k)},${Math.round(A[1] + (B[1] - A[1]) * k)},${Math.round(A[2] + (B[2] - A[2]) * k)})`;
    }
  }
  return stops[stops.length - 1][1];
}
const HEIGHT_STOPS: Array<[number, string]> = [[0, '#13384f'], [0.22, '#2e6fa3'], [0.34, '#caa86a'], [0.5, '#4d8c45'], [0.72, '#6b5a3a'], [0.88, '#9a8a6a'], [1, '#f2f2f2']];
const HEAT_STOPS: Array<[number, string]> = [[0, '#2f7d3a'], [0.5, '#e2c24a'], [1, '#d9483b']];
const VALUE_STOPS: Array<[number, string]> = [[0, '#b03a2e'], [0.5, '#e2c24a'], [1, '#3fae5a']];

function baseOverlayColor(tile: Tile): string {
  if (tile.t === 'water') return '#16323f';
  if (tile.t === 'road') return '#33343a';
  if (isZone(tile.t)) return '#283228';
  if (tile.t === 'tree') return '#1d2e22';
  return '#1b2620';
}
function layerColor(tile: Tile, layer: ViewLayer): string | null {
  switch (layer) {
    case 'height':
      return gradient(HEIGHT_STOPS, tile.height);
    case 'traffic':
      return tile.t === 'road' ? gradient(HEAT_STOPS, tile.traffic) : null;
    case 'underground':
      return null;
    case 'power':
      if (tile.t === 'plant') return '#ffc933';
      if (isZone(tile.t)) return tile.powered ? '#37c4d6' : '#d9483b';
      if (tile.t === 'wire' || tile.t === 'road' || tile.t === 'park' || tile.t === 'civic') return tile.powered ? '#2f8f9c' : '#5a4a4a';
      return null;
    case 'landvalue':
      return isZone(tile.t) ? gradient(VALUE_STOPS, tile.value) : null;
    default:
      return null;
  }
}
function drawOverlay(ctx: Ctx, map: GameMap, layer: ViewLayer): void {
  for (let sum = 0; sum <= 2 * (N - 1); sum++) {
    for (let gx = Math.max(0, sum - (N - 1)); gx <= Math.min(N - 1, sum); gx++) {
      const gy = sum - gx;
      const tile = map[gy][gx];
      const c = layerColor(tile, layer);
      poly(ctx, tileBase(gx, gy), c ?? baseOverlayColor(tile));
    }
  }
}
const CAR_COLORS = ['#c94b3d', '#3f6fb0', '#e2e2e6', '#3a3a40', '#c9a53a', '#4a8a5a'];
function drawCars(ctx: Ctx, map: GameMap, tile: Tile, gx: number, gy: number, frame: number): void {
  const isRoad = (dx: number, dy: number) => map[gy + dy]?.[gx + dx]?.t === 'road';
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
  const conns = DIRS.filter(([dx, dy]) => isRoad(dx, dy));
  if (!conns.length) return;
  const n = tile.traffic > 0.5 ? 2 : tile.traffic > 0.1 || tile.noise % 5 === 0 ? 1 : 0;
  for (let i = 0; i < n; i++) {
    const [dx, dy] = conns[(tile.noise + i) % conns.length];
    const speed = 0.005 + 0.003 * ((tile.noise >> 2) % 3);
    const t01 = ((frame * speed + tile.noise * 0.137 + i * 0.47) % 1 + 1) % 1;
    const s01 = t01 * 2 - 1; // sweep through the tile along the connection axis
    const lane = (i % 2 ? -1 : 1) * 0.14;
    const px = isoX(gx + 0.5 + dx * 0.5 * s01 - dy * lane, gy + 0.5 + dy * 0.5 * s01 + dx * lane);
    const py = isoY(gx + 0.5 + dx * 0.5 * s01 - dy * lane, gy + 0.5 + dy * 0.5 * s01 + dx * lane);
    const col = CAR_COLORS[(tile.noise + i * 3) % CAR_COLORS.length];
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(px - 1.9, py - 0.4, 3.8, 1.6); // ground shadow
    ctx.fillStyle = col;
    ctx.fillRect(px - 1.8, py - 1.8, 3.6, 2);
    ctx.fillStyle = shade(col, 0.62);
    ctx.fillRect(px - 0.9, py - 2.4, 1.8, 1); // cabin
  }
}
function drawSubway(ctx: Ctx, map: GameMap, gx: number, gy: number, zoom: number): void {
  const cx = isoX(gx + 0.5, gy + 0.5);
  const cy = isoY(gx + 0.5, gy + 0.5);
  const isSub = (dx: number, dy: number) => {
    const q = map[gy + dy]?.[gx + dx];
    return q?.under === 'subway' || q?.t === 'station';
  };
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
  const conns = DIRS.filter(([dx, dy]) => isSub(dx, dy));
  const targets = conns.length ? conns : ([[1, 0]] as unknown as typeof conns);
  ctx.lineCap = 'round';
  for (const pass of [0, 1] as const) {
    ctx.strokeStyle = pass === 0 ? '#33291d' : '#d8b06a';
    ctx.lineWidth = (pass === 0 ? 5 : 1.4) / zoom;
    ctx.setLineDash(pass === 1 ? [3 / zoom, 2 / zoom] : []);
    for (const [dx, dy] of targets) {
      const ex = isoX(gx + 0.5 + dx * 0.5, gy + 0.5 + dy * 0.5);
      const ey = isoY(gx + 0.5 + dx * 0.5, gy + 0.5 + dy * 0.5);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.lineCap = 'butt';
}
function drawUnderground(ctx: Ctx, map: GameMap, zoom: number): void {
  for (let sum = 0; sum <= 2 * (N - 1); sum++) {
    for (let gx = Math.max(0, sum - (N - 1)); gx <= Math.min(N - 1, sum); gx++) {
      const gy = sum - gx;
      const tile = map[gy][gx];
      const b = tileBase(gx, gy);
      poly(ctx, b, tile.t === 'water' ? '#0d1c26' : '#141b16');
      // faint surface ghost so you keep your bearings
      if (tile.t === 'road') poly(ctx, b, null, 'rgba(140,140,150,0.28)', 1 / zoom);
      else if (isZone(tile.t) && tile.lvl > 0) poly(ctx, b, null, 'rgba(120,150,120,0.16)', 1 / zoom);
    }
  }
  for (let sum = 0; sum <= 2 * (N - 1); sum++) {
    for (let gx = Math.max(0, sum - (N - 1)); gx <= Math.min(N - 1, sum); gx++) {
      const gy = sum - gx;
      const tile = map[gy][gx];
      if (tile.under === 'pipe') drawPipe(ctx, tile, map, gx, gy, zoom);
      else if (tile.under === 'subway') drawSubway(ctx, map, gx, gy, zoom);
      if (tile.t === 'pump') {
        const cx = isoX(gx + 0.5, gy + 0.5), cy = isoY(gx + 0.5, gy + 0.5);
        ctx.fillStyle = tile.watered ? '#5ad0ff' : '#4a6a7a';
        ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
      } else if (tile.t === 'station') {
        const cx = isoX(gx + 0.5, gy + 0.5), cy = isoY(gx + 0.5, gy + 0.5);
        ctx.fillStyle = '#e88a3c';
        ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1c130a'; ctx.font = 'bold 6px monospace'; ctx.textAlign = 'center';
        ctx.fillText('M', cx, cy + 2); ctx.textAlign = 'left';
      }
    }
  }
}
function drawCliffs(ctx: Ctx, map: GameMap, tile: Tile, gx: number, gy: number): void {
  const e = elevLevel(tile);
  if (!e) return;
  const b = tileBase(gx, gy);
  const south = map[gy + 1]?.[gx];
  const east = map[gy]?.[gx + 1];
  const dEast = (e - (east ? elevLevel(east) : 0)) * ELEV_STEP;
  const dSouth = (e - (south ? elevLevel(south) : 0)) * ELEV_STEP;
  const rocky = e >= 33;
  if (dEast > 0) poly(ctx, [b[1], b[2], [b[2][0], b[2][1] + dEast], [b[1][0], b[1][1] + dEast]], rocky ? '#7c7468' : '#6b5136');
  if (dSouth > 0) poly(ctx, [b[2], b[3], [b[3][0], b[3][1] + dSouth], [b[2][0], b[2][1] + dSouth]], rocky ? '#645c50' : '#54402b');
}
function drawHover(ctx: Ctx, map: GameMap, hover: GridPoint, tool: ToolId, zoom: number, elevated: boolean): void {
  if (hover.gx < 0 || hover.gy < 0 || hover.gx >= N || hover.gy >= N || tool === 'pan') return;
  const e = elevated ? elevLevel(map[hover.gy][hover.gx]) * ELEV_STEP : 0;
  if (e) ctx.translate(0, -e);
  poly(ctx, tileBase(hover.gx, hover.gy), null, '#ffffff', 1 / zoom);
  if (tool === 'plant' || tool === 'waste' || tool === 'civic' || tool === 'landmark') {
    const footprint: Pt[] = [
      tileBase(hover.gx, hover.gy)[0],
      tileBase(hover.gx + 1, hover.gy)[1],
      tileBase(hover.gx + 1, hover.gy + 1)[2],
      tileBase(hover.gx, hover.gy + 1)[3],
    ];
    poly(ctx, footprint, null, '#ffc933', 1 / zoom);
  }
  if (e) ctx.translate(0, e);
}

function drawPreview(ctx: Ctx, map: GameMap, preview: PreviewInput | null | undefined, zoom: number, elevated: boolean): void {
  if (!preview || preview.cells.length === 0) return;
  for (const c of preview.cells) {
    const ct = map[c.gy]?.[c.gx];
    const e = elevated && ct ? elevLevel(ct) * ELEV_STEP : 0;
    if (e) ctx.translate(0, -e);
    let fill: string;
    if (!c.ok) fill = 'rgba(222,70,60,0.5)';           // blocked cell — red overrides
    else if (preview.tool === 'R') fill = 'rgba(70,200,100,0.5)';
    else if (preview.tool === 'C') fill = 'rgba(80,150,235,0.5)';
    else if (preview.tool === 'I') fill = 'rgba(232,205,72,0.55)';
    else fill = 'rgba(90,225,130,0.55)';                // road / wire / pipe — valid green
    poly(ctx, tileBase(c.gx, c.gy), fill, 'rgba(255,255,255,0.4)', 0.6 / zoom);
    if (e) ctx.translate(0, e);
  }
  const last = preview.cells[preview.cells.length - 1];
  const fx = isoX(last.gx + 0.5, last.gy + 0.5);
  const fy = isoY(last.gx + 0.5, last.gy + 0.5);
  const label = '§' + preview.cost.toLocaleString('en-US');
  ctx.font = `bold ${13 / zoom}px monospace`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 3 / zoom;
  ctx.strokeStyle = 'rgba(0,0,0,0.78)';
  ctx.strokeText(label, fx, fy - 16 / zoom);
  ctx.fillStyle = preview.affordable ? '#eaffea' : '#ff6b6b'; // affordability = cost color
  ctx.fillText(label, fx, fy - 16 / zoom);
  ctx.textAlign = 'left';
}
export interface PreviewInput { tool: ToolId; cost: number; affordable: boolean; cells: { gx: number; gy: number; ok: boolean }[]; }
export interface SceneInput { map: GameMap; cam: Camera; hover: GridPoint; tool: ToolId; frame: number; layer: ViewLayer; preview?: PreviewInput | null; }
export function drawScene(ctx: Ctx, canvas: HTMLCanvasElement, input: SceneInput): void {
  const { map, cam, hover, tool, frame, layer, preview } = input;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(cam.z, 0, 0, cam.z, canvas.width / 2 + cam.x, ORIGIN_Y + cam.y);
  if (layer === 'underground') {
    drawUnderground(ctx, map, cam.z);
    drawPreview(ctx, map, preview, cam.z, false);
    drawHover(ctx, map, hover, tool, cam.z, false);
    return;
  }
  if (layer !== 'none') {
    drawOverlay(ctx, map, layer);
    drawPreview(ctx, map, preview, cam.z, false);
    drawHover(ctx, map, hover, tool, cam.z, false);
    return;
  }
  const cullL = (-canvas.width / 2 - cam.x) / cam.z - 72;
  const cullR = (canvas.width / 2 - cam.x) / cam.z + 72;
  const cullT = (-ORIGIN_Y - cam.y) / cam.z - 150;
  const cullB = (canvas.height - ORIGIN_Y - cam.y) / cam.z + 60;
  for (let sum = 0; sum <= 2 * (N - 1); sum++) {
    for (let gx = Math.max(0, sum - (N - 1)); gx <= Math.min(N - 1, sum); gx++) {
      const gy = sum - gx;
      const tile = map[gy][gx];
      const wx = isoX(gx, gy);
      if (wx < cullL || wx > cullR) continue;
      const wy = isoY(gx, gy);
      if (wy < cullT || wy > cullB) continue;
      const e = elevLevel(tile) * ELEV_STEP;
      if (e) ctx.translate(0, -e);
      drawGround(ctx, map, tile, gx, gy, frame);
      drawCliffs(ctx, map, tile, gx, gy);
      if (tile.t === 'road') { drawRoadMarkings(ctx, map, gx, gy, cam.z); drawCars(ctx, map, tile, gx, gy, frame); }
      else if (tile.t === 'wire') drawWirePole(ctx, map, gx, gy, cam.z);
      else if (tile.t === 'pump') drawPump(ctx, map, tile, gx, gy);
      else if (tile.t === 'station') drawStation(ctx, gx, gy);
      else if (tile.t === 'park') drawParkProps(ctx, gx, gy);
      else if (isZone(tile.t)) drawZoneBuilding(ctx, tile, gx, gy, cam.z, frame);
      else if (tile.t === 'plant' && tile.origin && tile.origin.ox + 1 === gx && tile.origin.oy + 1 === gy) {
        drawPlant(ctx, PLANTS[tile.plantId ?? 'coal'], tile.origin.ox, tile.origin.oy);
      }
      else if (tile.t === 'waste' && tile.origin && tile.origin.ox + 1 === gx && tile.origin.oy + 1 === gy) {
        drawWaste(ctx, WASTEWORKS[tile.wasteId ?? 'landfill'], tile, tile.origin.ox, tile.origin.oy);
      }
      else if (tile.t === 'civic' && tile.origin && tile.origin.ox + 1 === gx && tile.origin.oy + 1 === gy) {
        drawCivic(ctx, CIVICS[tile.civicId ?? 'police'], tile, tile.origin.ox, tile.origin.oy);
      }
      else if (tile.t === 'landmark' && tile.origin && tile.origin.ox + 1 === gx && tile.origin.oy + 1 === gy) {
        drawEiffel(ctx, tile.origin.ox, tile.origin.oy);
      }
      if (e) ctx.translate(0, e);
    }
  }
  drawPreview(ctx, map, preview, cam.z, true);
  drawHover(ctx, map, hover, tool, cam.z, true);
}
