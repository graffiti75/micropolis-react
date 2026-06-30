import { useGameStore, useHud } from '../game/context';
import type { ToolId } from '../game/types';
import { Minimap } from './Minimap';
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
      <div className={`tool ${hud.tool === 'plant' ? 'active' : ''}`} onClick={() => store.setTool('plant')}>
        <span className="ico">🏭</span>
        Power Plant
        <span className="cost">§2,500</span>
      </div>
      <Minimap onFocusTile={onFocusTile} />
    </div>
  );
}
