import { useGameStore, useHud } from '../game/context';
import { ORDINANCES, ORDINANCE_ORDER } from '../game/ordinances';
import { Modal } from './Modal';
export function OrdinancesWindow({ onClose }: { onClose: () => void }) {
  const hud = useHud();
  const store = useGameStore();
  return (
    <Modal title="City Ordinances" onClose={onClose} width={470}>
      <p className="budget-hint" style={{ marginTop: 0 }}>Citywide policies. Monthly cost scales with population; effects apply immediately.</p>
      <ul className="ord-list">
        {ORDINANCE_ORDER.map((id) => {
          const d = ORDINANCES[id];
          const locked = d.year > hud.year;
          const on = hud.ordinances[id];
          const c = Math.round(d.costBase + d.costPerPop * hud.pop);
          const costLabel = locked ? `from ${d.year}` : c > 0 ? `−§${c}/mo` : c < 0 ? `+§${Math.abs(c)}/mo` : 'free';
          return (
            <li key={id} className={`ord-row bevel-in ${on ? 'on' : ''}`}>
              <span className="ord-ico">{d.icon}</span>
              <div className="ord-info">
                <span className="ord-name">{d.name}</span>
                <span className="ord-blurb">{d.blurb}</span>
              </div>
              <span className={`ord-cost ${c < 0 && !locked ? 'pos' : ''}`}>{costLabel}</span>
              <button
                className={`menu-btn small ${on ? '' : 'danger'}`}
                disabled={locked}
                style={locked ? { opacity: 0.4 } : undefined}
                onClick={() => store.toggleOrdinance(id)}
              >
                {locked ? '🔒' : on ? 'ON' : 'OFF'}
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
