import { useEffect, useRef } from 'react';
import { useGameStore, useHud } from '../game/context';
import { N } from '../game/constants';
import { drawMinimap, MINIMAP_SIZE } from '../rendering/minimap';
export function Minimap({ onFocusTile }: { onFocusTile: (gx: number, gy: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const store = useGameStore();
  const { mapVersion } = useHud();
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) drawMinimap(ctx, store.map);
  }, [store, mapVersion]);
  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const gx = Math.floor(((e.clientX - r.left) / r.width) * N);
    const gy = Math.floor(((e.clientY - r.top) / r.height) * N);
    onFocusTile(gx, gy);
  };
  return (
    <div id="minimapWrap" className="bevel-in">
      <canvas id="minimap" ref={ref} width={MINIMAP_SIZE} height={MINIMAP_SIZE} onClick={handleClick} />
    </div>
  );
}
