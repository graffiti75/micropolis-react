import { useGameStore, useHud } from '../game/context';
import type { ViewLayer } from '../game/types';
const LAYERS: Array<{ id: ViewLayer; icon: string; label: string; legend: string }> = [
  { id: 'none', icon: '🗺️', label: 'Map', legend: '' },
  { id: 'traffic', icon: '🚦', label: 'Traffic', legend: 'green → red = congestion' },
  { id: 'underground', icon: '🚇', label: 'Underground', legend: 'blue = water pipes · grey = no supply' },
  { id: 'height', icon: '⛰️', label: 'Terrain', legend: 'blue low → green → brown → white high' },
  { id: 'power', icon: '⚡', label: 'Power', legend: 'cyan powered · red unpowered · yellow plant' },
  { id: 'landvalue', icon: '💰', label: 'Land Value', legend: 'red low → green high' },
];
export function LayerBar() {
  const hud = useHud();
  const store = useGameStore();
  const active = LAYERS.find((l) => l.id === hud.layer) ?? LAYERS[0];
  return (
    <div id="layerbar" className="bevel">
      <div className="layer-row">
        {LAYERS.map((l) => (
          <button
            key={l.id}
            className={`layer-btn ${hud.layer === l.id ? 'active' : ''}`}
            title={`${l.label}${l.legend ? ' — ' + l.legend : ''} (L to cycle)`}
            onClick={() => store.setLayer(l.id)}
          >
            <span className="layer-ico">{l.icon}</span>
            <span className="layer-label">{l.label}</span>
          </button>
        ))}
      </div>
      {active.legend && <div className="layer-legend">{active.legend}</div>}
    </div>
  );
}
