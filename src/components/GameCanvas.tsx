import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import { createCamera, focusTile, screenToTile, zoomCamera, isoY } from '../game/camera';
import { N, ORIGIN_Y } from '../game/constants';
import { useGameStore } from '../game/context';
import type { Camera, GridPoint, ToolId } from '../game/types';
import { drawScene } from '../rendering/renderer';
import { TOOL_ORDER } from './Toolbar';

export interface GameCanvasHandle {
  zoom(factor: number): void;
  focus(gx: number, gy: number): void;
}

export const GameCanvas = forwardRef<GameCanvasHandle>(function GameCanvas(_props, ref) {
  const store = useGameStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const camRef = useRef<Camera>(createCamera());
  const hoverRef = useRef<GridPoint>({ gx: -1, gy: -1 });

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

    let dragging = false;
    let panning = false;
    let lastP: { x: number; y: number } | null = null;
    let touchMode: 'pan' | 'place' | 'zoom' | null = null;
    let lastDist = 0;
    let lastPaint: { gx: number; gy: number } | null = null;

    // Bresenham: fill every tile between two points so fast drags leave no gaps.
    const paintLine = (a: GridPoint, b: GridPoint) => {
      let x0 = a.gx, y0 = a.gy;
      const x1 = b.gx, y1 = b.gy;
      const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
      const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx - dy;
      for (;;) {
        store.place(x0, y0);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; x0 += sx; }
        if (e2 < dx) { err += dx; y0 += sy; }
      }
    };

    const pos = (e: MouseEvent | Touch) => {
      const r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const tDist = (e: TouchEvent) => {
      const a = e.touches[0], b = e.touches[1];
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    };

    const onContextMenu = (e: Event) => e.preventDefault();
    const onMouseDown = (e: MouseEvent) => {
      const p = pos(e);
      if (e.button === 2 || e.button === 1 || store.tool === 'pan') {
        panning = true; lastP = p; return;
      }
      dragging = true;
      store.beginStroke();
      const start = screenToTile(p.x, p.y, cam, cv.width);
      store.place(start.gx, start.gy);
      lastPaint = start;
    };
    const onMouseUp = () => {
      if (dragging) store.endStroke();
      dragging = false;
      panning = false;
      lastPaint = null;
    };
    const onMouseMove = (e: MouseEvent) => {
      const p = pos(e);
      if (panning && lastP) {
        cam.x += p.x - lastP.x;
        cam.y += p.y - lastP.y;
        lastP = p;
        return;
      }
      hoverRef.current = screenToTile(p.x, p.y, cam, cv.width);
      if (dragging && store.tool !== 'select') {
        if (lastPaint) paintLine(lastPaint, hoverRef.current);
        else store.place(hoverRef.current.gx, hoverRef.current.gy);
        lastPaint = hoverRef.current;
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomCamera(cam, e.deltaY < 0 ? 1.12 : 1 / 1.12, cv.width, cv.height, pos(e));
    };

    const onTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      if (e.touches.length === 2) { touchMode = 'zoom'; lastDist = tDist(e); return; }
      const p = pos(e.touches[0]);
      if (store.tool === 'pan') { touchMode = 'pan'; lastP = p; }
      else {
        touchMode = 'place';
        store.beginStroke();
        const tilePos = screenToTile(p.x, p.y, cam, cv.width);
        hoverRef.current = tilePos;
        store.place(tilePos.gx, tilePos.gy);
        lastPaint = tilePos;
      }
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
      if (touchMode === 'pan' && lastP) {
        cam.x += p.x - lastP.x;
        cam.y += p.y - lastP.y;
        lastP = p;
      } else if (touchMode === 'place') {
        hoverRef.current = screenToTile(p.x, p.y, cam, cv.width);
        if (store.tool !== 'select') {
          if (lastPaint) paintLine(lastPaint, hoverRef.current);
          else store.place(hoverRef.current.gx, hoverRef.current.gy);
          lastPaint = hoverRef.current;
        }
      }
    };
    const onTouchEnd = () => {
      if (touchMode === 'place') store.endStroke();
      touchMode = null;
      lastPaint = null;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key;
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
      drawScene(ctx, cv, { map: store.map, cam, hover: hoverRef.current, tool: store.tool, frame, layer: store.layer });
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
