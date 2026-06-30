import { MONTHS } from '../game/constants';
import { useGameStore, useHud } from '../game/context';
import type { SpeedSetting } from '../game/types';
const fmt = (n: number) => n.toLocaleString('en-US');
function DemandBar({ label, value, cls }: { label: string; value: number; cls: string }) {
  return (
    <div className={`rcicol ${cls}`}>
      <div className="rcibarwrap">
        <div className="rcibar" style={{ height: `${Math.round(Math.max(0, value) * 100)}%`, opacity: value > 0 ? 1 : 0.25 }} />
      </div>
      <span>{label}</span>
    </div>
  );
}
const SPEED_ICONS = ['⏸', '▶', '▶▶', '▶▶▶'];
const SPEED_TITLES = ['Pause (space)', 'Normal speed', 'Fast', 'Cheetah'];
export function TopBar({ onZoom, onOpenBudget, onOpenLaws, onOpenDeals, onOpenMenu }: { onZoom: (factor: number) => void; onOpenBudget: () => void; onOpenLaws: () => void; onOpenDeals: () => void; onOpenMenu: () => void }) {
  const hud = useHud();
  const store = useGameStore();
  return (
    <div id="topbar" className="bevel">
      <span id="cityname">Microopolis</span>
      <div className="stat">
        <label>Funds</label>
        <span className="led" style={{ color: hud.funds < 0 ? 'var(--danger)' : undefined }}>§{fmt(hud.funds)}</span>
      </div>
      <div className="stat"><label>Pop</label><span className="led">{fmt(hud.pop)}</span></div>
      <div className="stat"><label>Jobs</label><span className="led">{fmt(hud.jobs)}</span></div>
      <div className="stat"><label>Date</label><span className="led">{MONTHS[hud.month]} {hud.year}</span></div>
      <div id="rci" className="bevel-in" title="Demand: Residential / Commercial / Industrial">
        <DemandBar label="R" value={hud.demand.R} cls="r" />
        <DemandBar label="C" value={hud.demand.C} cls="c" />
        <DemandBar label="I" value={hud.demand.I} cls="i" />
      </div>
      <div className="spacer" />
      <button className="btn bevel" title="City budget &amp; taxes" onClick={onOpenBudget}>📊 Budget</button>
      <button className="btn bevel" title="City ordinances" onClick={onOpenLaws}>📜 Laws</button>
      <button className="btn bevel" title="Neighbor deals" onClick={onOpenDeals}>🤝 Deals</button>
      <button className="btn bevel" title="Save / load city" onClick={onOpenMenu}>💾 City</button>
      <div id="speedbox">
        {SPEED_ICONS.map((icon, i) => (
          <button key={i} className={`btn bevel ${hud.speed === i ? 'active' : ''}`} title={SPEED_TITLES[i]} onClick={() => store.setSpeed(i as SpeedSetting)}>{icon}</button>
        ))}
      </div>
      <button className="btn bevel" title="Zoom out (-)" onClick={() => onZoom(1 / 1.25)}>−</button>
      <button className="btn bevel" title="Zoom in (+)" onClick={() => onZoom(1.25)}>+</button>
    </div>
  );
}
