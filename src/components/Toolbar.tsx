import { useState } from 'react';
import { useGameStore, useHud } from '../game/context';
import type { ToolId, ZoneType } from '../game/types';
import { PLANTS, PLANT_ORDER } from '../game/plants';
import { WASTEWORKS, WASTE_ORDER } from '../game/wasteworks';
import { CIVICS, CIVIC_ORDER } from '../game/civics';
import { LANDMARKS, LANDMARK_ORDER } from '../game/landmarks';
import { COST, DENSITIES, SUBWAY_YEAR } from '../game/constants';
import { Minimap } from './Minimap';

interface ToolDef { id: ToolId; icon: string; label: string; cost: string; }
// First ten drive the 1\u20139 / 0 number-key shortcuts (see GameCanvas).
export const TOOL_ORDER: ToolDef[] = [
  { id: 'select', icon: '\ud83d\udd0d', label: 'Inspect', cost: '\u00a0' },
  { id: 'pan', icon: '\u270b', label: 'Pan', cost: '\u00a0' },
  { id: 'bulldoze', icon: '\ud83d\ude9c', label: 'Bulldoze', cost: '\u00a75' },
  { id: 'road', icon: '\ud83d\udee3\ufe0f', label: 'Road', cost: '\u00a710' },
  { id: 'wire', icon: '\u26a1', label: 'Power Line', cost: '\u00a75' },
  { id: 'pipe', icon: '\ud83d\udfe6', label: 'Water Pipe', cost: '\u00a78' },
  { id: 'R', icon: '\ud83c\udfe0', label: 'Residential', cost: '\u00a730' },
  { id: 'C', icon: '\ud83c\udfec', label: 'Commercial', cost: '\u00a730' },
  { id: 'I', icon: '\ud83c\udfed', label: 'Industrial', cost: '\u00a730' },
  { id: 'park', icon: '\ud83c\udf33', label: 'Park', cost: '\u00a760' },
];
type Cat = 'zone' | 'transport' | 'util' | 'civic' | 'landmark';
const fmt = (n: number) => '\u00a7' + n.toLocaleString('en-US');
const ZONES: Array<{ z: ZoneType; icon: string; name: string }> = [
  { z: 'R', icon: '\ud83c\udfe0', name: 'Residential' },
  { z: 'C', icon: '\ud83c\udfec', name: 'Commercial' },
  { z: 'I', icon: '\ud83c\udfed', name: 'Industrial' },
];

function Row({ icon, label, cost, active, locked, lockTip, onPick, title }: { icon: string; label: string; cost: string; active: boolean; locked?: boolean; lockTip?: string; onPick: () => void; title?: string }) {
  return (
    <div
      className={`tool ${active ? 'active' : ''} ${locked ? 'locked' : ''}`}
      title={locked ? lockTip : title}
      onClick={() => { if (!locked) onPick(); }}
    >
      <span className="ico">{icon}</span>
      {label}
      <span className="cost">{locked ? `\ud83d\udd12 ${lockTip?.replace(/\\D/g, '') ?? ''}` : cost}</span>
    </div>
  );
}

export function Toolbar({ onFocusTile }: { onFocusTile: (gx: number, gy: number) => void }) {
  const hud = useHud();
  const store = useGameStore();
  const [open, setOpen] = useState<Cat | null>(null);
  const pick = (fn: () => void) => () => { fn(); setOpen(null); };
  const toggle = (c: Cat) => setOpen(open === c ? null : c);
  const catActive: Record<Cat, boolean> = {
    zone: hud.tool === 'R' || hud.tool === 'C' || hud.tool === 'I',
    transport: hud.tool === 'road' || hud.tool === 'subway' || hud.tool === 'station',
    util: ['wire', 'pipe', 'pump', 'plant', 'waste'].includes(hud.tool),
    civic: hud.tool === 'civic' || hud.tool === 'park',
    landmark: hud.tool === 'landmark',
  };
  return (
    <div id="toolbar" className="bevel">
      <div className="tool-mini-row">
        {(['select', 'pan', 'bulldoze'] as const).map((id) => (
          <div
            key={id}
            className={`tool-mini ${hud.tool === id ? 'active' : ''}`}
            title={id === 'select' ? 'Inspect' : id === 'pan' ? 'Pan' : 'Bulldoze (\u00a75) \u2014 also clears pipes & subway in the underground view'}
            onClick={() => { store.setTool(id); setOpen(null); }}
          >
            {id === 'select' ? '\ud83d\udd0d' : id === 'pan' ? '\u270b' : '\ud83d\ude9c'}
          </div>
        ))}
      </div>

      <div className="cat-wrap">
        <div className={`tool cat ${catActive.zone ? 'active' : ''} ${open === 'zone' ? 'open' : ''}`} onClick={() => toggle('zone')}>
          <span className="ico">\ud83c\udfd8\ufe0f</span>Zones<span className="cost">\u25b8</span>
        </div>
        {open === 'zone' && (
          <div className="flyout bevel">
            {ZONES.map(({ z, icon, name }) => (
              <div key={z}>
                <div className="tool-sep">{name}</div>
                {[1, 2, 3].map((d) => (
                  <Row
                    key={d}
                    icon={icon}
                    label={DENSITIES[d].label}
                    cost={fmt(COST[z] * DENSITIES[d].mult)}
                    active={hud.tool === z && hud.selectedDensity === d}
                    onPick={pick(() => store.setZone(z, d))}
                    title={`${DENSITIES[d].label} ${name.toLowerCase()} \u2014 grows to level ${DENSITIES[d].cap}`}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="cat-wrap">
        <div className={`tool cat ${catActive.transport ? 'active' : ''} ${open === 'transport' ? 'open' : ''}`} onClick={() => toggle('transport')}>
          <span className="ico">\ud83d\udee3\ufe0f</span>Transport<span className="cost">\u25b8</span>
        </div>
        {open === 'transport' && (
          <div className="flyout bevel">
            <Row icon="\ud83d\udee3\ufe0f" label="Road" cost="\u00a710" active={hud.tool === 'road'} onPick={pick(() => store.setTool('road'))} />
            <Row icon="\ud83d\ude87" label="Subway Line" cost="\u00a725" active={hud.tool === 'subway'} locked={!hud.godMode && hud.year < SUBWAY_YEAR} lockTip={`Unlocks in ${SUBWAY_YEAR}`} onPick={pick(() => store.setTool('subway'))} title="Underground rail \u2014 dig lines below anything but water" />
            <Row icon="\ud83d\ude89" label="Subway Station" cost="\u00a7500" active={hud.tool === 'station'} locked={!hud.godMode && hud.year < SUBWAY_YEAR} lockTip={`Unlocks in ${SUBWAY_YEAR}`} onPick={pick(() => store.setTool('station'))} title="Link two stations by subway to relieve road traffic" />
          </div>
        )}
      </div>

      <div className="cat-wrap">
        <div className={`tool cat ${catActive.util ? 'active' : ''} ${open === 'util' ? 'open' : ''}`} onClick={() => toggle('util')}>
          <span className="ico">\u26a1</span>Utilities<span className="cost">\u25b8</span>
        </div>
        {open === 'util' && (
          <div className="flyout bevel">
            <Row icon="\u26a1" label="Power Line" cost="\u00a75" active={hud.tool === 'wire'} onPick={pick(() => store.setTool('wire'))} />
            <Row icon="\ud83d\udfe6" label="Water Pipe" cost="\u00a78" active={hud.tool === 'pipe'} onPick={pick(() => store.setTool('pipe'))} />
            <Row icon="\ud83d\udca7" label="Water Pump" cost="\u00a7800" active={hud.tool === 'pump'} onPick={pick(() => store.setTool('pump'))} title="Place beside water; feeds the pipe network" />
            <div className="tool-sep">Power Plants</div>
            {PLANT_ORDER.map((id) => {
              const p = PLANTS[id];
              return <Row key={id} icon={p.icon} label={p.name} cost={fmt(p.cost)} active={hud.tool === 'plant' && hud.selectedPlant === id} locked={!hud.godMode && p.year > hud.year} lockTip={`Unlocks in ${p.year}`} onPick={pick(() => store.setPlant(id))} title={`${p.blurb} (${p.capacity} tiles)`} />;
            })}
            <div className="tool-sep">Waste</div>
            {WASTE_ORDER.map((id) => {
              const w = WASTEWORKS[id];
              return <Row key={id} icon={w.icon} label={w.name} cost={fmt(w.cost)} active={hud.tool === 'waste' && hud.selectedWaste === id} locked={!hud.godMode && w.year > hud.year} lockTip={`Unlocks in ${w.year}`} onPick={pick(() => store.setWaste(id))} title={w.blurb} />;
            })}
          </div>
        )}
      </div>

      <div className="cat-wrap">
        <div className={`tool cat ${catActive.civic ? 'active' : ''} ${open === 'civic' ? 'open' : ''}`} onClick={() => toggle('civic')}>
          <span className="ico">\ud83c\udfdb\ufe0f</span>Civic<span className="cost">\u25b8</span>
        </div>
        {open === 'civic' && (
          <div className="flyout bevel">
            {CIVIC_ORDER.map((id) => {
              const c = CIVICS[id];
              return <Row key={id} icon={c.icon} label={c.name} cost={fmt(c.cost)} active={hud.tool === 'civic' && hud.selectedCivic === id} locked={!hud.godMode && c.year > hud.year} lockTip={`Unlocks in ${c.year}`} onPick={pick(() => store.setCivic(id))} title={`${c.blurb} (r${c.radius})`} />;
            })}
            <Row icon="\ud83c\udf33" label="Park" cost="\u00a760" active={hud.tool === 'park'} onPick={pick(() => store.setTool('park'))} title="Green space \u2014 boosts nearby growth and land value" />
          </div>
        )}
      </div>

      <div className="cat-wrap">
        <div className={`tool cat ${catActive.landmark ? 'active' : ''} ${open === 'landmark' ? 'open' : ''}`} onClick={() => toggle('landmark')}>
          <span className="ico">\ud83d\uddfc</span>Landmarks<span className="cost">\u25b8</span>
        </div>
        {open === 'landmark' && (
          <div className="flyout bevel">
            {LANDMARK_ORDER.map((id) => {
              const l = LANDMARKS[id];
              return <Row key={id} icon={l.icon} label={l.name} cost={fmt(l.cost)} active={hud.tool === 'landmark' && hud.selectedLandmark === id} onPick={pick(() => store.setLandmark(id))} title={l.blurb} />;
            })}
          </div>
        )}
      </div>

      <div
        className={`tool god ${hud.godMode ? 'active' : ''}`}
        title="God Mode \u2014 unlock every unit regardless of year (toggle again to restore the timeline)"
        onClick={() => store.toggleGodMode()}
      >
        <span className="ico">{hud.godMode ? '\ud83d\udd13' : '\ud83d\udd12'}</span>
        God Mode
        <span className="cost">{hud.godMode ? 'ON' : 'off'}</span>
      </div>
      <Minimap onFocusTile={onFocusTile} />
    </div>
  );
}
