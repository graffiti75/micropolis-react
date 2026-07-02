import { isoX, isoY } from '../game/camera';
import { ELEV_STEP, N, ORIGIN_Y, PALETTE } from '../game/constants';
import { elevLevel, isZone, type GameMap } from '../game/grid';
import { PLANTS } from '../game/plants';
import { WASTEWORKS } from '../game/wasteworks';
import { CIVICS } from '../game/civics';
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

function drawGround(ctx: Ctx, tile: Tile, gx: number, gy: number, frame: number): void {
  const b = tileBase(gx, gy);
  const cx = isoX(gx + 0.5, gy + 0.5);
  const cy = isoY(gx + 0.5, gy + 0.5);
  if (tile.t === 'water') {
    const hi = Math.sin(frame / 40 + (gx + gy)) > 0.6;
    poly(ctx, b, hi ? PALETTE.waterHi : PALETTE.water);
    return;
  }
  const grass = PALETTE.grass[tile.noise % 3];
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
  if (tile.t === 'road') {
    poly(ctx, b, '#9a9aa2'); // sidewalk apron
    const inset = b.map(([x, y]): Pt => [x + (cx - x) * 0.22, y + (cy - y) * 0.22]);
    poly(ctx, inset, '#3f4046'); // asphalt
    return;
  }
  if (tile.t === 'park') { poly(ctx, b, PALETTE.parkTop); return; }
  if (tile.t === 'plant') { poly(ctx, b, '#6a6a70'); return; }
  if (tile.t === 'waste') { poly(ctx, b, '#5a5247'); return; }
  if (tile.t === 'civic') { poly(ctx, b, PALETTE.concrete); return; }
  if (tile.t === 'pump') { poly(ctx, b, PALETTE.concrete); return; }
  if (tile.t === 'station') { poly(ctx, b, PALETTE.concrete); return; }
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
  // curb on every edge that does NOT meet another road → roads merge seamlessly
  ctx.strokeStyle = '#c9c9d2';
  ctx.lineWidth = 1.1 / zoom;
  for (const e of edges) {
    if (!isRoad(e.dx, e.dy)) {
      ctx.beginPath(); ctx.moveTo(e.a[0], e.a[1]); ctx.lineTo(e.c[0], e.c[1]); ctx.stroke();
    }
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
function drawWirePole(ctx: Ctx, gx: number, gy: number, zoom: number): void {
  const cx = isoX(gx + 0.5, gy + 0.5);
  const cy = isoY(gx + 0.5, gy + 0.5);
  ctx.strokeStyle = PALETTE.wire;
  ctx.lineWidth = 1.6 / zoom;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 4, cy - 8); ctx.lineTo(cx + 4, cy - 8); ctx.stroke();
}
function drawPipe(ctx: Ctx, tile: Tile, map: GameMap, gx: number, gy: number, zoom: number): void {
  const cx = isoX(gx + 0.5, gy + 0.5);
  const cy = isoY(gx + 0.5, gy + 0.5);
  const col = tile.watered ? PALETTE.pipe : '#3a4a52';
  const isPipe = (dx: number, dy: number) => {
    const q = map[gy + dy]?.[gx + dx];
    return q?.under === 'pipe' || q?.t === 'pump';
  };
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
  const conns = DIRS.filter(([dx, dy]) => isPipe(dx, dy));
  ctx.lineCap = 'round';
  if (conns.length === 0) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 3); ctx.lineTo(cx + 4, cy); ctx.lineTo(cx, cy + 3); ctx.lineTo(cx - 4, cy);
    ctx.closePath(); ctx.fill();
  } else {
    for (const pass of [0, 1] as const) {
      ctx.strokeStyle = pass === 0 ? '#1c262c' : col;
      ctx.lineWidth = (pass === 0 ? 4.6 : 2.6) / zoom;
      for (const [dx, dy] of conns) {
        const ex = isoX(gx + 0.5 + dx * 0.5, gy + 0.5 + dy * 0.5);
        const ey = isoY(gx + 0.5 + dx * 0.5, gy + 0.5 + dy * 0.5);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
      }
    }
    ctx.fillStyle = '#1c262c';
    ctx.beginPath(); ctx.arc(cx, cy, 3 / zoom + 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(cx, cy, 2 / zoom + 0.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.lineCap = 'butt';
  if (tile.watered) {
    ctx.fillStyle = 'rgba(190,233,255,.55)';
    ctx.beginPath(); ctx.arc(cx - 0.6, cy - 0.8, 0.9, 0, Math.PI * 2); ctx.fill();
  }
}
function drawPump(ctx: Ctx, tile: Tile, gx: number, gy: number): void {
  drawPrismAt(ctx, gx, gy, 1, 1, 12, '#6fb7d6', '#3f8aa8', '#5aa6c6');
  const cx = isoX(gx + 0.5, gy + 0.5);
  const cy = isoY(gx + 0.5, gy + 0.5) - 12;
  ctx.fillStyle = tile.watered ? '#bfe9ff' : '#7a8a92';
  ctx.beginPath(); ctx.arc(cx, cy - 1, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx, cy - 5); ctx.lineTo(cx - 2.2, cy - 1); ctx.lineTo(cx + 2.2, cy - 1);
  ctx.closePath(); ctx.fill();
}
function drawStation(ctx: Ctx, gx: number, gy: number): void {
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
  ctx.fillStyle = '#2e6b33';
  ctx.beginPath(); ctx.arc(cx - 4, cy - 4, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 4, cy - 2, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9cfa0';
  ctx.fillRect(cx - 3, cy + 1, 6, 1.5);
}
function drawZoneBuilding(ctx: Ctx, tile: Tile, gx: number, gy: number, zoom: number, frame: number): void {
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
    const h = 5 + tile.lvl * 6 + (tile.noise % 5);
    drawPrism(ctx, gx, gy, h, PALETTE.roof[zone], PALETTE.wallDark[zone], PALETTE.wallLight[zone], 0.18, zoom);
    ctx.fillStyle = tile.powered ? 'rgba(255,235,150,.85)' : 'rgba(40,40,50,.8)';
    for (let r = 0; r < tile.lvl; r++) {
      ctx.fillRect(cx - 5, cy - 5 - r * 6, 2, 2.5);
      ctx.fillRect(cx + 3, cy - 5 - r * 6, 2, 2.5);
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
  const cx = isoX(ox + 1, oy + 1);
  const cy = isoY(ox + 1, oy + 1);
  if (def.id === 'landfill') {
    const fill = tile.lvl / 100;
    const h = 4 + fill * 12;
    for (const [mx, my, mr] of [[-6, 1, 7], [4, -2, 6], [0, 3, 8]] as const) {
      ctx.fillStyle = shade('#6b5a3a', 0.9 + mr * 0.02);
      ctx.beginPath(); ctx.ellipse(cx + mx, cy + my - h * 0.5, mr, h * 0.55, 0, Math.PI, 0); ctx.fill();
    }
    ctx.fillStyle = '#c9c2ae'; ctx.fillRect(cx - 5, cy - h - 1, 1.6, 1.6);
    ctx.fillStyle = '#7fae6a'; ctx.fillRect(cx + 3, cy - h + 1, 1.6, 1.6);
    ctx.fillStyle = '#b06a5a'; ctx.fillRect(cx - 1, cy - h - 3, 1.6, 1.6);
    ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 0.9;
    for (let f = -3; f <= 3; f++) { ctx.beginPath(); ctx.moveTo(cx + f * 4, cy + 6); ctx.lineTo(cx + f * 4, cy + 3); ctx.stroke(); }
    if (tile.lvl >= 100) {
      ctx.fillStyle = '#e2c24a'; ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center';
      ctx.fillText('FULL', cx, cy - h - 5); ctx.textAlign = 'left';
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
function drawCivic(ctx: Ctx, def: CivicDef, tile: Tile, ox: number, oy: number): void {
  drawPrismAt(ctx, ox, oy, 2, 2, 17, def.color, shade(def.color, 1.25), shade(def.color, 0.62));
  const cx = isoX(ox + 1, oy + 1);
  const cy = isoY(ox + 1, oy + 1) - 17;
  if (def.id === 'police') {
    ctx.fillStyle = '#ffd34a';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? 2 : 4.4;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = cx + Math.cos(a) * rr, py = cy + 4 + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  } else if (def.id === 'fire') {
    ctx.fillStyle = '#e8e0d0';
    ctx.fillRect(cx - 8, cy + 6, 6, 7); ctx.fillRect(cx + 2, cy + 6, 6, 7);
    ctx.fillStyle = '#ff5a4a';
    ctx.beginPath(); ctx.arc(cx, cy - 2, 1.8, 0, Math.PI * 2); ctx.fill();
  } else if (def.id === 'school') {
    ctx.fillStyle = '#b04a3a';
    ctx.beginPath(); ctx.moveTo(cx - 9, cy + 3); ctx.lineTo(cx, cy - 5); ctx.lineTo(cx + 9, cy + 3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e6e8ec'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx, cy - 5); ctx.lineTo(cx, cy - 13); ctx.stroke();
    ctx.fillStyle = '#d9483b'; ctx.fillRect(cx, cy - 13, 5, 3);
  } else { // hospital
    ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - 6, cy + 2, 12, 3.4); ctx.fillRect(cx - 1.7, cy - 2.4, 3.4, 12);
    ctx.fillStyle = '#d9483b'; ctx.fillRect(cx - 4.6, cy + 3, 9.2, 1.6); ctx.fillRect(cx - 0.8, cy - 1, 1.6, 9.2);
  }
  if (!tile.powered && (Math.floor(Date.now() / 250)) % 2 === 0) {
    ctx.fillStyle = '#ffd400';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('⚡', cx, cy - 6);
  }
  ctx.textAlign = 'left';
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
  if (dEast > 0) poly(ctx, [b[1], b[2], [b[2][0], b[2][1] + dEast], [b[1][0], b[1][1] + dEast]], '#6b5136');
  if (dSouth > 0) poly(ctx, [b[2], b[3], [b[3][0], b[3][1] + dSouth], [b[2][0], b[2][1] + dSouth]], '#54402b');
}
function drawHover(ctx: Ctx, map: GameMap, hover: GridPoint, tool: ToolId, zoom: number, elevated: boolean): void {
  if (hover.gx < 0 || hover.gy < 0 || hover.gx >= N || hover.gy >= N || tool === 'pan') return;
  const e = elevated ? elevLevel(map[hover.gy][hover.gx]) * ELEV_STEP : 0;
  if (e) ctx.translate(0, -e);
  poly(ctx, tileBase(hover.gx, hover.gy), null, '#ffffff', 1 / zoom);
  if (tool === 'plant' || tool === 'waste' || tool === 'civic') {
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
      drawGround(ctx, tile, gx, gy, frame);
      drawCliffs(ctx, map, tile, gx, gy);
      if (tile.t === 'road') drawRoadMarkings(ctx, map, gx, gy, cam.z);
      else if (tile.t === 'wire') drawWirePole(ctx, gx, gy, cam.z);
      else if (tile.t === 'pump') drawPump(ctx, tile, gx, gy);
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
      if (e) ctx.translate(0, e);
    }
  }
  drawPreview(ctx, map, preview, cam.z, true);
  drawHover(ctx, map, hover, tool, cam.z, true);
}
