import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import { createCamera, focusTile, pickTile, screenToTile, zoomCamera, isoY } from '../game/camera';
import { N, ORIGIN_Y, COST, DENSITIES } from '../game/constants';
import { useGameStore } from '../game/context';
import type { Camera, GridPoint, ToolId } from '../game/types';
import { drawScene } from '../rendering/renderer';
import { TOOL_ORDER } from './Toolbar';

export interface GameCanvasHandle {
  zoom(factor: number): void;
  focus(gx: number, gy: number): void;
}

/** A pending "blueprint" stroke: planned tiles drawn as a ghost, committed on release. */
type PreviewState = {
  tool: ToolId;
  cost: number;
  affordable: boolean;
  cells: { gx: number; gy: number; ok: boolean }[];
};

export const GameCanvas = forwardRef<GameCanvasHandle>(function GameCanvas(_props, ref) {
  const store = useGameStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const camRef = useRef<Camera>(createCamera());
  const hoverRef = useRef<GridPoint>({ gx: -1, gy: -1 });
  const previewRef = useRef<PreviewState | null>(null);

  useImperativeHandle(ref, () => ({
    zoom(factor: number) {
      const cv = canvasRef.current;
      if (cv) zoomCamera(camRef.current, factor, cv.width, cv.height);
    },
    focus(gx: number, gy: number) {
      const cv = canvasRef.current;
      if (cv) focusTile(camRef.current, gx, gy, cv.height);
    },
  }));

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const cam = camRef.current;

    const resize = () => {
      const parent = cv.parentElement;
      if (!parent) return;
      cv.width = parent.clientWidth;
      cv.height = parent.clientHeight;
    };
    resize();
    cam.x = 0;
    cam.y = -isoY(N / 2, N / 2) * cam.z + cv.height / 2 - ORIGIN_Y;
    window.addEventListener('resize', resize);

    let panning = false;
    let lastP: { x: number; y: number } | null = null;
    let touchMode: 'pan' | 'blueprint' | 'zoom' | null = null;
    let lastDist = 0;
    let strokeStart: GridPoint | null = null;

    const STROKE_TOOLS: ToolId[] = ['road', 'wire', 'pipe', 'subway', 'R', 'C', 'I'];
    const isStroke = (t: ToolId) => STROKE_TOOLS.includes(t);
    const isZoneTool = (t: ToolId) => t === 'R' || t === 'C' || t === 'I';

    const cellOk = (gx: number, gy: number, t: ToolId): boolean => {
      const size = store.map.length;
      if (gx < 0 || gy < 0 || gx >= size || gy >= size) return false;
      const c = store.map[gy][gx];
      if (isZoneTool(t)) return c.t === 'grass' || c.t === 'tree';
      if (t === 'pipe' || t === 'subway') return c.t !== 'water' && (c.under === 'none' || c.under === t);
      return c.t !== 'water'; // road / wire
    };
    // Terrain is drawn with elevation; picking must account for it on the surface view only.
    const pick = (x: number, y: number) =>
      store.layer === 'none' ? pickTile(store.map, x, y, cam, cv.width) : screenToTile(x, y, cam, cv.width);

    // L-shaped path (single 90° elbow): run the dominant axis first, then turn once.
    const linePath = (a: GridPoint, b: GridPoint): GridPoint[] => {
      const out: GridPoint[] = [];
      if (Math.abs(b.gx - a.gx) >= Math.abs(b.gy - a.gy)) {
        const sx = b.gx >= a.gx ? 1 : -1;
        for (let x = a.gx; x !== b.gx + sx; x += sx) out.push({ gx: x, gy: a.gy });
        const sy = b.gy >= a.gy ? 1 : -1;
        for (let y = a.gy + sy; y !== b.gy + sy; y += sy) out.push({ gx: b.gx, gy: y });
      } else {
        const sy = b.gy >= a.gy ? 1 : -1;
        for (let y = a.gy; y !== b.gy + sy; y += sy) out.push({ gx: a.gx, gy: y });
        const sx = b.gx >= a.gx ? 1 : -1;
        for (let x = a.gx + sx; x !== b.gx + sx; x += sx) out.push({ gx: x, gy: b.gy });
      }
      return out;
    };
    const rectPath = (a: GridPoint, b: GridPoint): GridPoint[] => {
      const out: GridPoint[] = [];
      const x0 = Math.min(a.gx, b.gx), x1 = Math.max(a.gx, b.gx);
      const y0 = Math.min(a.gy, b.gy), y1 = Math.max(a.gy, b.gy);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push({ gx: x, gy: y });
      return out;
    };
    const buildPreview = (end: GridPoint) => {
      if (!strokeStart) { previewRef.current = null; return; }
      const t = store.tool;
      const cells = isZoneTool(t) ? rectPath(strokeStart, end) : linePath(strokeStart, end);
      const unit = store.godMode ? 0 : isZoneTool(t) ? COST[t as keyof typeof COST] * DENSITIES[store.selectedDensity].mult : (COST[t as keyof typeof COST] ?? 0);
      const cost = cells.length * unit;
      previewRef.current = {
        tool: t,
        cost,
        affordable: store.godMode || cost <= store.funds,
        cells: cells.map((c) => ({ gx: c.gx, gy: c.gy, ok: cellOk(c.gx, c.gy, t) })),
      };
    };
    const commitPreview = () => {
      const pv = previewRef.current;
      previewRef.current = null;
      strokeStart = null;
      if (!pv) return;
      store.beginStroke();
      for (const c of pv.cells) store.place(c.gx, c.gy);
      store.endStroke();
    };
    const cancelPreview = () => { previewRef.current = null; strokeStart = null; };

    const pos = (e: MouseEvent | Touch) => {
      const r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const tDist = (e: TouchEvent) => {
      const a = e.touches[0], b = e.touches[1];
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    };

    const onContextMenu = (e: Event) => { e.preventDefault(); cancelPreview(); };
    const onMouseDown = (e: MouseEvent) => {
      const p = pos(e);
      if (e.button === 2 || e.button === 1 || store.tool === 'pan') { panning = true; lastP = p; return; }
      if (e.button !== 0) return;
      const tile = pick(p.x, p.y);
      hoverRef.current = tile;
      if (isStroke(store.tool)) { strokeStart = tile; buildPreview(tile); }
      else { store.place(tile.gx, tile.gy); } // select inspects; park/plant/pump = single click
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 2 || e.button === 1) { panning = false; return; }
      if (strokeStart) commitPreview();
      panning = false;
    };
    const onMouseMove = (e: MouseEvent) => {
      const p = pos(e);
      if (panning && lastP) { cam.x += p.x - lastP.x; cam.y += p.y - lastP.y; lastP = p; return; }
      hoverRef.current = pick(p.x, p.y);
      if (strokeStart) buildPreview(hoverRef.current);
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomCamera(cam, e.deltaY < 0 ? 1.12 : 1 / 1.12, cv.width, cv.height, pos(e));
    };

    const onTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      if (e.touches.length === 2) { touchMode = 'zoom'; lastDist = tDist(e); cancelPreview(); return; }
      const p = pos(e.touches[0]);
      const tile = pick(p.x, p.y);
      hoverRef.current = tile;
      if (store.tool === 'pan') { touchMode = 'pan'; lastP = p; }
      else if (isStroke(store.tool)) { touchMode = 'blueprint'; strokeStart = tile; buildPreview(tile); }
      else { touchMode = null; store.place(tile.gx, tile.gy); }
    };
    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      if (touchMode === 'zoom' && e.touches.length === 2) {
        const d = tDist(e);
        zoomCamera(cam, d / lastDist, cv.width, cv.height);
        lastDist = d;
        return;
      }
      const p = pos(e.touches[0]);
      if (touchMode === 'pan' && lastP) { cam.x += p.x - lastP.x; cam.y += p.y - lastP.y; lastP = p; }
      else if (touchMode === 'blueprint') { hoverRef.current = pick(p.x, p.y); buildPreview(hoverRef.current); }
    };
    const onTouchEnd = () => {
      if (touchMode === 'blueprint') commitPreview();
      touchMode = null;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key;
      if (k === 'Escape') cancelPreview();
      if (k === 'ArrowLeft') cam.x += 40;
      if (k === 'ArrowRight') cam.x -= 40;
      if (k === 'ArrowUp') cam.y += 40;
      if (k === 'ArrowDown') cam.y -= 40;
      if (k === '+' || k === '=') zoomCamera(cam, 1.2, cv.width, cv.height);
      if (k === '-') zoomCamera(cam, 1 / 1.2, cv.width, cv.height);
      if (k === ' ') { e.preventDefault(); store.togglePause(); }
      const n = parseInt(k, 10);
      if (k >= '1' && k <= '9') store.setTool(TOOL_ORDER[n - 1].id as ToolId);
      else if (k === '0' && TOOL_ORDER.length >= 10) store.setTool(TOOL_ORDER[9].id as ToolId);
      else if (k === 'l' || k === 'L') {
        const order = ['none', 'traffic', 'underground', 'height', 'power', 'landvalue'] as const;
        store.setLayer(order[(order.indexOf(store.layer) + 1) % order.length]);
      }
    };

    cv.addEventListener('contextmenu', onContextMenu);
    cv.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    cv.addEventListener('mousemove', onMouseMove);
    cv.addEventListener('wheel', onWheel, { passive: false });
    cv.addEventListener('touchstart', onTouchStart, { passive: false });
    cv.addEventListener('touchmove', onTouchMove, { passive: false });
    cv.addEventListener('touchend', onTouchEnd);
    window.addEventListener('keydown', onKeyDown);

    let frame = 0;
    let raf = 0;
    let seenN = store.map.length;
    const loop = (now: number) => {
      frame++;
      if (store.map.length !== seenN) {
        seenN = store.map.length;
        cam.x = 0;
        cam.y = -isoY(seenN / 2, seenN / 2) * cam.z + cv.height / 2 - ORIGIN_Y;
      }
      store.tick(now);
      drawScene(ctx, cv, { map: store.map, cam, hover: hoverRef.current, tool: store.tool, frame, layer: store.layer, preview: previewRef.current });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      cv.removeEventListener('contextmenu', onContextMenu);
      cv.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      cv.removeEventListener('mousemove', onMouseMove);
      cv.removeEventListener('wheel', onWheel);
      cv.removeEventListener('touchstart', onTouchStart);
      cv.removeEventListener('touchmove', onTouchMove);
      cv.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [store]);

  return <canvas id="game" ref={canvasRef} />;
});
