type Ctx = CanvasRenderingContext2D;

/**
 * Pre-rendered sprite cache — the SC3K trick, done live.
 * Every building is painted ONCE at 3x resolution onto an offscreen canvas,
 * given an ambient-occlusion ground shadow and a film-grain texture pass,
 * then blitted with drawImage every frame. Scaling the 3x canvas down gives
 * the soft, anti-aliased, "rendered model" look of a real sprite set.
 */
const SPRITE_RES = 3;
const cache = new Map<string, HTMLCanvasElement>();

/** Optional external sprite atlas (e.g. a Kenney pack) dropped in public/sprites/. */
interface AtlasEntry { src: string; w: number; h: number; ax: number; ay: number; }
const overrides = new Map<string, { img: HTMLImageElement; e: AtlasEntry }>();
if (typeof window !== 'undefined' && typeof fetch !== 'undefined') {
  fetch('/sprites/manifest.json')
    .then((r) => (r.ok ? r.json() : null))
    .then((m: Record<string, AtlasEntry> | null) => {
      if (!m) return;
      for (const [key, e] of Object.entries(m)) {
        const img = new Image();
        img.onload = () => overrides.set(key, { img, e });
        img.src = '/sprites/' + e.src;
      }
    })
    .catch(() => undefined);
}

function bake(key: string, wx: number, wy: number, w: number, h: number, margin: number, aoR: number, paint: (c: Ctx) => void): HTMLCanvasElement {
  let cv = cache.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas');
  cv.width = Math.ceil(w * SPRITE_RES);
  cv.height = Math.ceil(h * SPRITE_RES);
  const c = cv.getContext('2d')!;
  c.scale(SPRITE_RES, SPRITE_RES);
  c.translate(w / 2 - wx, h - margin - wy);
  // ambient-occlusion pool grounding the building
  const g = c.createRadialGradient(wx, wy + 2, 1, wx, wy + 2, aoR);
  g.addColorStop(0, 'rgba(0,0,0,0.36)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.beginPath(); c.ellipse(wx, wy + 2, aoR, aoR * 0.42, 0, 0, Math.PI * 2); c.fill();
  paint(c);
  // film grain: breaks the flat vector fills into a rendered-texture surface
  const img = c.getImageData(0, 0, cv.width, cv.height);
  const d = img.data;
  let seed = 0x2545f49;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const n = ((seed >> 16) % 11) - 5;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  c.putImageData(img, 0, 0);
  cache.set(key, cv);
  return cv;
}

/** Draw sprite `key` anchored at world point (wx, wy); bakes on first use. */
export function blit(ctx: Ctx, key: string, wx: number, wy: number, w: number, h: number, margin: number, aoR: number, paint: (c: Ctx) => void): void {
  const ov = overrides.get(key);
  if (ov) { ctx.drawImage(ov.img, wx - ov.e.ax, wy - ov.e.ay, ov.e.w, ov.e.h); return; }
  const s = bake(key, wx, wy, w, h, margin, aoR, paint);
  ctx.drawImage(s, wx - w / 2, wy - (h - margin), w, h);
}
