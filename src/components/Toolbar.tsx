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
// First ten drive the 1–9 / 0 number-key shortcuts (see GameCanvas).
export const TOOL_ORDER: ToolDef[] = [
  { id: 'select', icon: '🔍', label: 'Inspect', cost: ' ' },
  { id: 'pan', icon: '✋', label: 'Pan', cost: ' ' },
  { id: 'bulldoze', icon: '🚜', label: 'Bulldoze', cost: '§5' },
  { id: 'road', icon: '🛣️', label: 'Road', cost: '§10' },
  { id: 'wire', icon: '⚡', label: 'Power Line', cost: '§5' },
  { id: 'pipe', icon: '🟦', label: 'Water Pipe', cost: '§8' },
  { id: 'R', icon: '🏠', label: 'Residential', cost: '§30' },
  { id: 'C', icon: '🏬', label: 'Commercial', cost: '§30' },
  { id: 'I', icon: '🏭', label: 'Industrial', cost: '§30' },
  { id: 'park', icon: '🌳', label: 'Park', cost: '§60' },
];
type Cat = 'zone' | 'transport' | 'util' | 'civic' | 'landmark';
const fmt = (n: number) => '§' + n.toLocaleString('en-US');
const ZONES: Array<{ z: ZoneType; icon: string; name: string }> = [
  { z: 'R', icon: '🏠', name: 'Residential' },
  { z: 'C', icon: '🏬', name: 'Commercial' },
  { z: 'I', icon: '🏭', name: 'Industrial' },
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
      <span className="cost">{locked ? `🔒 ${lockTip?.replace(/\D/g, '') ?? ''}` : cost}</span>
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
            title={id === 'select' ? 'Inspect' : id === 'pan' ? 'Pan' : 'Bulldoze (§5) — also clears pipes & subway in the underground view'}
            onClick={() => { store.setTool(id); setOpen(null); }}
          >
            {id === 'select' ? '🔍' : id === 'pan' ? '✋' : '🚜'}
          </div>
        ))}
      </div>

      <div className="cat-wrap">
        <div className={`tool cat ${catActive.zone ? 'active' : ''} ${open === 'zone' ? 'open' : ''}`} onClick={() => toggle('zone')}>
          <span className="ico">🏘️</span>Zones<span className="cost">▸</span>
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
                    title={`${DENSITIES[d].label} ${name.toLowerCase()} — grows to level ${DENSITIES[d].cap}`}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="cat-wrap">
        <div className={`tool cat ${catActive.transport ? 'active' : ''} ${open === 'transport' ? 'open' : ''}`} onClick={() => toggle('transport')}>
          <span className="ico">🛣️</span>Transport<span className="cost">▸</span>
        </div>
        {open === 'transport' && (
          <div className="flyout bevel">
            <Row icon="🛣️" label="Road" cost="§10" active={hud.tool === 'road'} onPick={pick(() => store.setTool('road'))} />
            <Row icon="🚇" label="Subway Line" cost="§25" active={hud.tool === 'subway'} locked={!hud.godMode && hud.year < SUBWAY_YEAR} lockTip={`Unlocks in ${SUBWAY_YEAR}`} onPick={pick(() => store.setTool('subway'))} title="Underground rail — dig lines below anything but water" />
            <Row icon="🚉" label="Subway Station" cost="§500" active={hud.tool === 'station'} locked={!hud.godMode && hud.year < SUBWAY_YEAR} lockTip={`Unlocks in ${SUBWAY_YEAR}`} onPick={pick(() => store.setTool('station'))} title="Link two stations by subway to relieve road traffic" />
          </div>
        )}
      </div>

      <div className="cat-wrap">
        <div className={`tool cat ${catActive.util ? 'active' : ''} ${open === 'util' ? 'open' : ''}`} onClick={() => toggle('util')}>
          <span className="ico">⚡</span>Utilities<span className="cost">▸</span>
        </div>
        {open === 'util' && (
          <div className="flyout bevel">
            <Row icon="⚡" label="Power Line" cost="§5" active={hud.tool === 'wire'} onPick={pick(() => store.setTool('wire'))} />
            <Row icon="🟦" label="Water Pipe" cost="§8" active={hud.tool === 'pipe'} onPick={pick(() => store.setTool('pipe'))} />
            <Row icon="💧" label="Water Pump" cost="§800" active={hud.tool === 'pump'} onPick={pick(() => store.setTool('pump'))} title="Place beside water; feeds the pipe network" />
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
          <span className="ico">🏛️</span>Civic<span className="cost">▸</span>
        </div>
        {open === 'civic' && (
          <div className="flyout bevel">
            {CIVIC_ORDER.map((id) => {
              const c = CIVICS[id];
              return <Row key={id} icon={c.icon} label={c.name} cost={fmt(c.cost)} active={hud.tool === 'civic' && hud.selectedCivic === id} locked={!hud.godMode && c.year > hud.year} lockTip={`Unlocks in ${c.year}`} onPick={pick(() => store.setCivic(id))} title={`${c.blurb} (r${c.radius})`} />;
            })}
            <Row icon="🌳" label="Park" cost="§60" active={hud.tool === 'park'} onPick={pick(() => store.setTool('park'))} title="Green space — boosts nearby growth and land value" />
          </div>
        )}
      </div>

      <div className="cat-wrap">
        <div className={`tool cat ${catActive.landmark ? 'active' : ''} ${open === 'landmark' ? 'open' : ''}`} onClick={() => toggle('landmark')}>
          <span className="ico">🗼</span>Landmarks<span className="cost">▸</span>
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
        title="God Mode — unlock every unit regardless of year (toggle again to restore the timeline)"
        onClick={() => store.toggleGodMode()}
      >
        <span className="ico">{hud.godMode ? '🔓' : '🔒'}</span>
        God Mode
        <span className="cost">{hud.godMode ? 'ON' : 'off'}</span>
      </div>
      <Minimap onFocusTile={onFocusTile} />
    </div>
  );
}
