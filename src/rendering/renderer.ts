import { isoX, isoY } from '../game/camera';
import { N, ORIGIN_Y, PALETTE } from '../game/constants';
import { isZone, type GameMap } from '../game/grid';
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
  if (tile.t === 'road') { poly(ctx, b, PALETTE.roadTop); return; }
  if (tile.t === 'park') { poly(ctx, b, PALETTE.parkTop); return; }
  if (tile.t === 'plant') { poly(ctx, b, '#6a6a70'); return; }
  if (tile.t === 'waste') { poly(ctx, b, '#5a5247'); return; }
  if (tile.t === 'civic') { poly(ctx, b, PALETTE.concrete); return; }
  if (tile.t === 'pipe') { poly(ctx, b, grass); return; }
  if (tile.t === 'pump') { poly(ctx, b, PALETTE.concrete); return; }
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
  ctx.strokeStyle = '#9c9ca6';
  ctx.lineWidth = 1.3 / zoom;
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
    const t = map[gy + dy]?.[gx + dx]?.t;
    return t === 'pipe' || t === 'pump';
  };
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
  const conns = DIRS.filter(([dx, dy]) => isPipe(dx, dy));
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.4 / zoom;
  ctx.lineCap = 'round';
  if (conns.length === 0) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 3); ctx.lineTo(cx + 4, cy); ctx.lineTo(cx, cy + 3); ctx.lineTo(cx - 4, cy);
    ctx.closePath(); ctx.fill();
  } else {
    for (const [dx, dy] of conns) {
      const ex = isoX(gx + 0.5 + dx * 0.5, gy + 0.5 + dy * 0.5);
      const ey = isoY(gx + 0.5 + dx * 0.5, gy + 0.5 + dy * 0.5);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
    }
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(cx, cy, 2.1, 0, Math.PI * 2); ctx.fill();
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
  drawPrismAt(ctx, ox, oy, 2, 2, 22, def.color, shade(def.color, 1.28), shade(def.color, 0.62));
  const cx = isoX(ox + 1, oy + 1);
  const cy = isoY(ox + 1, oy + 1) - 22;
  // emblem identifying the plant type
  ctx.textAlign = 'center';
  ctx.font = '13px monospace';
  ctx.fillText(def.icon, cx, cy + 4);
  ctx.textAlign = 'left';
}
function drawWaste(ctx: Ctx, def: WasteDef, tile: Tile, ox: number, oy: number): void {
  const fill = def.id === 'landfill' ? tile.lvl / 100 : 1;
  const h = def.id === 'landfill' ? 4 + fill * 12 : 16;
  drawPrismAt(ctx, ox, oy, 2, 2, h, def.color, shade(def.color, 1.25), shade(def.color, 0.62));
  const cx = isoX(ox + 1, oy + 1);
  const cy = isoY(ox + 1, oy + 1) - h;
  if (def.id === 'incinerator') { ctx.fillStyle = '#555'; ctx.fillRect(cx + 3, cy - 12, 3.5, 12); }
  ctx.textAlign = 'center';
  ctx.font = '12px monospace';
  ctx.fillText(def.icon, cx, cy + 4);
  if (def.id === 'landfill' && tile.lvl >= 100) {
    ctx.fillStyle = '#e2c24a';
    ctx.font = 'bold 7px monospace';
    ctx.fillText('FULL', cx, cy - 5);
  }
  ctx.textAlign = 'left';
}
function drawCivic(ctx: Ctx, def: CivicDef, tile: Tile, ox: number, oy: number): void {
  drawPrismAt(ctx, ox, oy, 2, 2, 17, def.color, shade(def.color, 1.25), shade(def.color, 0.62));
  const cx = isoX(ox + 1, oy + 1);
  const cy = isoY(ox + 1, oy + 1) - 17;
  ctx.textAlign = 'center';
  ctx.font = '12px monospace';
  ctx.fillText(def.icon, cx, cy + 4);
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
      if (tile.t === 'pipe' || tile.t === 'pump') return tile.watered ? '#3aa0c4' : '#3a4a52';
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
function drawHover(ctx: Ctx, hover: GridPoint, tool: ToolId, zoom: number): void {
  if (hover.gx < 0 || hover.gy < 0 || hover.gx >= N || hover.gy >= N || tool === 'pan') return;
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
}

function drawPreview(ctx: Ctx, preview: PreviewInput | null | undefined, zoom: number): void {
  if (!preview || preview.cells.length === 0) return;
  for (const c of preview.cells) {
    let fill: string;
    if (!c.ok) fill = 'rgba(222,70,60,0.5)';           // blocked cell — red overrides
    else if (preview.tool === 'R') fill = 'rgba(70,200,100,0.5)';
    else if (preview.tool === 'C') fill = 'rgba(80,150,235,0.5)';
    else if (preview.tool === 'I') fill = 'rgba(232,205,72,0.55)';
    else fill = 'rgba(90,225,130,0.55)';                // road / wire / pipe — valid green
    poly(ctx, tileBase(c.gx, c.gy), fill, 'rgba(255,255,255,0.4)', 0.6 / zoom);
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
  if (layer !== 'none') {
    drawOverlay(ctx, map, layer);
    drawHover(ctx, hover, tool, cam.z);
    return;
  }
  for (let sum = 0; sum <= 2 * (N - 1); sum++) {
    for (let gx = Math.max(0, sum - (N - 1)); gx <= Math.min(N - 1, sum); gx++) {
      const gy = sum - gx;
      const tile = map[gy][gx];
      drawGround(ctx, tile, gx, gy, frame);
      if (tile.t === 'road') drawRoadMarkings(ctx, map, gx, gy, cam.z);
      else if (tile.t === 'wire') drawWirePole(ctx, gx, gy, cam.z);
      else if (tile.t === 'pipe') drawPipe(ctx, tile, map, gx, gy, cam.z);
      else if (tile.t === 'pump') drawPump(ctx, tile, gx, gy);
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
    }
  }
  drawPreview(ctx, preview, cam.z);
  drawHover(ctx, hover, tool, cam.z);
}
