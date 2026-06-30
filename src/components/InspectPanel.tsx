import { useGameStore, useHud } from '../game/context';
import { MAINTENANCE, PLANT_CAPACITY, YIELD_PER_LEVEL } from '../game/constants';
import { isZone, roadNear, tileAt } from '../game/grid';
import type { ZoneType } from '../game/types';
const NAMES: Record<string, string> = {
  grass: 'Open Land', tree: 'Forest', water: 'Lake', road: 'Road', wire: 'Power Line',
  R: 'Residential Zone', C: 'Commercial Zone',
  I: 'Industrial Zone', plant: 'Power Plant', park: 'Park',
};
const ok = (text: string) => <span style={{ color: 'var(--ok)' }}>{text}</span>;
const bad = (text: string) => <span style={{ color: 'var(--danger)' }}>{text}</span>;
export function InspectPanel() {
  const hud = useHud();
  const store = useGameStore();
  const point = hud.inspected;
  if (!point) return null;
  const tile = tileAt(store.map, point.gx, point.gy);
  if (!tile) return null;
  return (
    <div id="inspect" className="bevel">
      <span className="close" onClick={() => store.inspect(null)}>✕</span>
      <h4>{NAMES[tile.t] ?? tile.t}</h4>
      <div>
        Tile {point.gx}, {point.gy}
        {isZone(tile.t) && (
          <>
            <br />Density: {tile.lvl ? '▮'.repeat(tile.lvl) : 'undeveloped'}
            <br />Power: {tile.powered ? ok('connected') : bad('NO POWER')}
            <br />Road access: {roadNear(store.map, point.gx, point.gy) ? ok('yes') : bad('none nearby')}
            <br />
            {tile.t === 'R'
              ? `Residents: ${tile.lvl * YIELD_PER_LEVEL.R}`
              : `Jobs: ${tile.lvl * YIELD_PER_LEVEL[tile.t as ZoneType]}`}
          </>
        )}
        {tile.t === 'plant' && (
          <>
            <br />Type: Power Plant
            <br />Output: {PLANT_CAPACITY} tiles
            <br />Maintenance: §{MAINTENANCE.plant}/mo
          </>
        )}
        {tile.t === 'road' && <><br />Maintenance: §0.20/mo</>}
        {tile.t === 'wire' && <><br />Maintenance: §0.05/mo</>}
        {tile.t === 'park' && <><br />Boosts nearby growth.<br />Maintenance: §3/mo</>}
      </div>
    </div>
  );
}
