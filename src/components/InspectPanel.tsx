import { useGameStore, useHud } from '../game/context';
import { DENSITIES, PUMP_CAPACITY, YIELD_PER_LEVEL } from '../game/constants';
import { LANDMARKS } from '../game/landmarks';
import { adjacentToWater, isZone, roadNear, tileAt } from '../game/grid';
import { PLANTS } from '../game/plants';
import { WASTEWORKS } from '../game/wasteworks';
import { CIVICS, S_POLICE, S_FIRE, S_HEALTH, S_EDU } from '../game/civics';
import type { ZoneType } from '../game/types';
const NAMES: Record<string, string> = {
  grass: 'Open Land', tree: 'Forest', water: 'Lake', road: 'Road', wire: 'Power Line',
  station: 'Subway Station', pump: 'Water Pump', landmark: 'Landmark', R: 'Residential Zone', C: 'Commercial Zone',
  I: 'Industrial Zone', plant: 'Power Plant', waste: 'Waste Facility', civic: 'Civic Building', park: 'Park',
};
const SERVICE_LABELS: Array<[number, string]> = [[S_POLICE, 'Police'], [S_FIRE, 'Fire'], [S_HEALTH, 'Health'], [S_EDU, 'Education']];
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
        {tile.under !== 'none' && (<><br />Underground: {tile.under === 'pipe' ? (tile.watered ? ok('Water pipe (supplied)') : bad('Water pipe (dry)')) : 'Subway tunnel'}</>)}
        {tile.t === 'station' && (<><br />Serves nearby roads when linked by subway to another station<br />Maintenance: §8/mo</>)}
        {tile.t === 'landmark' && (
          <>
            <br />{LANDMARKS[tile.landmarkId ?? 'eiffel'].name}
            <br />{LANDMARKS[tile.landmarkId ?? 'eiffel'].blurb}
            <br />Maintenance: §{LANDMARKS[tile.landmarkId ?? 'eiffel'].maint}/mo
          </>
        )}
        {isZone(tile.t) && (tile.abandoned ? (
          <><br />{bad('ABANDONED \u2014 no tax, drags neighborhood value')}<br />Restore power + road access and demand to reoccupy</>
        ) : null)}
        {isZone(tile.t) && (<><br />Density: {DENSITIES[tile.density ?? 1].label}</>)}
        {isZone(tile.t) && (
          <>
            <br />Density: {tile.lvl ? '▮'.repeat(tile.lvl) : 'undeveloped'}
            <br />Power: {tile.powered ? ok('connected') : bad('NO POWER')}
            <br />Road access: {roadNear(store.map, point.gx, point.gy) ? ok('yes') : bad('none nearby')}
            <br />Water: {tile.watered ? ok('supplied') : bad('none nearby')}
            <br />Land value: {Math.round(tile.value * 100)}%
            <br />Services: {tile.services ? SERVICE_LABELS.filter(([b]) => tile.services & b).map(([, l]) => l).join(', ') : bad('none')}
            <br />
            {tile.t === 'R'
              ? `Residents: ${tile.lvl * YIELD_PER_LEVEL.R}`
              : `Jobs: ${tile.lvl * YIELD_PER_LEVEL[tile.t as ZoneType]}`}
            {!tile.watered && tile.lvl >= 2 && (<><br />{bad('Needs water to grow past level 2')}</>)}
          </>
        )}
        {tile.t === 'plant' && (
          <>
            <br />Type: {PLANTS[tile.plantId ?? 'coal'].name}
            <br />Output: {PLANTS[tile.plantId ?? 'coal'].capacity} tiles
            <br />Maintenance: §{PLANTS[tile.plantId ?? 'coal'].maint}/mo
          </>
        )}
        {tile.t === 'waste' && (() => {
          const def = WASTEWORKS[tile.wasteId ?? 'landfill'];
          return (
            <>
              <br />Type: {def.name}
              {def.id === 'recycling' ? (<><br />Cuts garbage {Math.round(def.reduce * 100)}%</>) : (<><br />Handles {def.capacity} tons/mo</>)}
              {def.id === 'landfill' && (<><br />{tile.lvl >= 100 ? bad('FULL — replace it') : `Filled: ${Math.round(tile.lvl)}%`}</>)}
              <br />Maintenance: §{def.maint}/mo
            </>
          );
        })()}
        {tile.t === 'civic' && (() => {
          const def = CIVICS[tile.civicId ?? 'police'];
          return (
            <>
              <br />Type: {def.name}
              <br />Coverage radius: {def.radius}
              <br />Status: {tile.powered ? ok('powered') : bad('NO POWER — no coverage')}
              <br />Maintenance: §{def.maint}/mo
            </>
          );
        })()}
        {tile.t === 'pump' && (
          <>
            <br />Water source: {adjacentToWater(store.map, point.gx, point.gy) ? ok('touching water') : bad('not on water')}
            <br />Supplies up to {PUMP_CAPACITY} pipe tiles.
            <br />Maintenance: §30/mo
          </>
        )}
        {tile.t === 'road' && <><br />Maintenance: §0.20/mo</>}
        {tile.t === 'wire' && <><br />Maintenance: §0.05/mo</>}
        {tile.t === 'park' && <><br />Boosts nearby growth.<br />Maintenance: §3/mo</>}
      </div>
    </div>
  );
}
