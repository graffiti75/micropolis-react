import { N } from '../game/constants';
import type { GameMap } from '../game/grid';
const SIZE = 80;
type RGB = [number, number, number];
function tileColor(map: GameMap, gx: number, gy: number): RGB {
  const t = map[gy][gx];
  switch (t.t) {
    case 'water': return [46, 111, 163];
    case 'tree': return [35, 80, 40];
    case 'road': return [80, 80, 86];
    case 'wire': return [122, 106, 74];
    case 'pump': return [90, 166, 198];
    case 'station': return [235, 140, 60];
    case 'landmark': return [212, 175, 55];
    case 'park': return [95, 174, 87];
    case 'plant': return [200, 60, 50];
    case 'waste': return [120, 100, 60];
    case 'civic': return [90, 120, 200];
    case 'R': return t.lvl ? [70, 200, 110] : [40, 110, 65];
    case 'C': return t.lvl ? [100, 160, 255] : [55, 90, 140];
    case 'I': return t.lvl ? [255, 210, 90] : [140, 115, 55];
    default: return [60, 110, 55];
  }
}
export function drawMinimap(ctx: CanvasRenderingContext2D, map: GameMap): void {
  const img = ctx.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const gx = Math.floor((x / SIZE) * N);
      const gy = Math.floor((y / SIZE) * N);
      const [r, g, b] = tileColor(map, gx, gy);
      const i = (y * SIZE + x) * 4;
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
}
export const MINIMAP_SIZE = SIZE;
