import { useGameStore, useHud } from '../game/context';
import type { ToolId } from '../game/types';
import { PLANTS, PLANT_ORDER } from '../game/plants';
import { WASTEWORKS, WASTE_ORDER } from '../game/wasteworks';
import { CIVICS, CIVIC_ORDER } from '../game/civics';
import { Minimap } from './Minimap';
import { SUBWAY_YEAR } from '../game/constants';
interface ToolDef { id: ToolId; icon: string; label: string; cost: string; }
// First ten drive the 1–9 / 0 number-key shortcuts (see GameCanvas).
export const TOOL_ORDER: ToolDef[] = [
  { id: 'select', icon: '🔍', label: 'Inspect', cost: '\u00a0' },
  { id: 'pan', icon: '✋', label: 'Pan', cost: '\u00a0' },
  { id: 'bulldoze', icon: '🚜', label: 'Bulldoze', cost: '§5' },
  { id: 'road', icon: '🛣️', label: 'Road', cost: '§10' },
  { id: 'wire', icon: '⚡', label: 'Power Line', cost: '§5' },
  { id: 'pipe', icon: '🟦', label: 'Water Pipe', cost: '§8' },
  { id: 'R', icon: '🏠', label: 'Residential', cost: '§30' },
  { id: 'C', icon: '🏬', label: 'Commercial', cost: '§30' },
  { id: 'I', icon: '🏭', label: 'Industrial', cost: '§30' },
  { id: 'park', icon: '🌳', label: 'Park', cost: '§60' },
];
const fmt = (n: number) => '§' + n.toLocaleString('en-US');
export function Toolbar({ onFocusTile }: { onFocusTile: (gx: number, gy: number) => void }) {
  const hud = useHud();
  const store = useGameStore();
  return (
    <div id="toolbar" className="bevel">
      {TOOL_ORDER.map((tool) => (
        <div key={tool.id} className={`tool ${hud.tool === tool.id ? 'active' : ''}`} onClick={() => store.setTool(tool.id)}>
          <span className="ico">{tool.icon}</span>
          {tool.label}
          <span className="cost">{tool.cost}</span>
        </div>
      ))}
      <div className={`tool ${hud.tool === 'pump' ? 'active' : ''}`} onClick={() => store.setTool('pump')}>
        <span className="ico">💧</span>
        Water Pump
        <span className="cost">§800</span>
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
      <div className="tool-sep">Transit</div>
      {(['subway', 'station'] as const).map((id) => {
        const locked = !hud.godMode && hud.year < SUBWAY_YEAR;
        return (
          <div
            key={id}
            className={`tool ${hud.tool === id ? 'active' : ''} ${locked ? 'locked' : ''}`}
            title={locked ? `Unlocks in ${SUBWAY_YEAR}` : id === 'subway' ? 'Underground rail — dig lines below anything but the lake' : 'Surface station — link two by subway to relieve road traffic'}
            onClick={() => { if (!locked) store.setTool(id); }}
          >
            <span className="ico">{id === 'subway' ? '🚇' : '🚉'}</span>
            {id === 'subway' ? 'Subway Line' : 'Subway Station'}
            <span className="cost">{locked ? `🔒 ${SUBWAY_YEAR}` : id === 'subway' ? '§25' : '§500'}</span>
          </div>
        );
      })}
      <div className="tool-sep">Power Plants</div>
      {PLANT_ORDER.map((id) => {
        const p = PLANTS[id];
        const locked = !hud.godMode && p.year > hud.year;
        const active = hud.tool === 'plant' && hud.selectedPlant === id;
        return (
          <div
            key={id}
            className={`tool ${active ? 'active' : ''} ${locked ? 'locked' : ''}`}
            title={locked ? `Unlocks in ${p.year}` : `${p.blurb} (${p.capacity} tiles)`}
            onClick={() => { if (!locked) store.setPlant(id); }}
          >
            <span className="ico">{p.icon}</span>
            {p.name}
            <span className="cost">{locked ? `🔒 ${p.year}` : fmt(p.cost)}</span>
          </div>
        );
      })}
      <div className="tool-sep">Waste</div>
      {WASTE_ORDER.map((id) => {
        const w = WASTEWORKS[id];
        const locked = !hud.godMode && w.year > hud.year;
        const active = hud.tool === 'waste' && hud.selectedWaste === id;
        return (
          <div
            key={id}
            className={`tool ${active ? 'active' : ''} ${locked ? 'locked' : ''}`}
            title={locked ? `Unlocks in ${w.year}` : w.blurb}
            onClick={() => { if (!locked) store.setWaste(id); }}
          >
            <span className="ico">{w.icon}</span>
            {w.name}
            <span className="cost">{locked ? `🔒 ${w.year}` : fmt(w.cost)}</span>
          </div>
        );
      })}
      <div className="tool-sep">Civic</div>
      {CIVIC_ORDER.map((id) => {
        const c = CIVICS[id];
        const locked = !hud.godMode && c.year > hud.year;
        const active = hud.tool === 'civic' && hud.selectedCivic === id;
        return (
          <div
            key={id}
            className={`tool ${active ? 'active' : ''} ${locked ? 'locked' : ''}`}
            title={locked ? `Unlocks in ${c.year}` : `${c.blurb} (r${c.radius})`}
            onClick={() => { if (!locked) store.setCivic(id); }}
          >
            <span className="ico">{c.icon}</span>
            {c.name}
            <span className="cost">{locked ? `🔒 ${c.year}` : fmt(c.cost)}</span>
          </div>
        );
      })}
      <Minimap onFocusTile={onFocusTile} />
    </div>
  );
}
