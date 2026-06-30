import { useGameStore, useHud } from '../game/context';
import { DEALS, DEAL_ORDER } from '../game/neighbors';
import { Modal } from './Modal';
export function NeighborsWindow({ onClose }: { onClose: () => void }) {
  const hud = useHud();
  const store = useGameStore();
  return (
    <Modal title="Neighbor Deals" onClose={onClose} width={470}>
      <p className="budget-hint" style={{ marginTop: 0 }}>Trade power, water and garbage with nearby cities. Fixed monthly terms; capacity changes apply at once.</p>
      <ul className="ord-list">
        {DEAL_ORDER.map((id) => {
          const d = DEALS[id];
          const on = hud.deals[id];
          const c = d.monthly;
          const costLabel = c > 0 ? `−§${c}/mo` : c < 0 ? `+§${Math.abs(c)}/mo` : 'free';
          return (
            <li key={id} className={`ord-row bevel-in ${on ? 'on' : ''}`}>
              <span className="ord-ico">{d.icon}</span>
              <div className="ord-info">
                <span className="ord-name">{d.name} · {d.neighbor}</span>
                <span className="ord-blurb">{d.blurb}</span>
              </div>
              <span className={`ord-cost ${c < 0 ? 'pos' : ''}`}>{costLabel}</span>
              <button className={`menu-btn small ${on ? '' : 'danger'}`} onClick={() => store.toggleDeal(id)}>{on ? 'ON' : 'OFF'}</button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
