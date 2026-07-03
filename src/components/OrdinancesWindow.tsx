import { useGameStore, useHud } from '../game/context';
import { ORDINANCES, ORDINANCE_ORDER, ordinanceMonthlyCost } from '../game/ordinances';
import { Modal } from './Modal';

export function OrdinancesWindow({ onClose }: { onClose: () => void }) {
  const hud = useHud();
  const store = useGameStore();
  const enacted = ORDINANCE_ORDER.filter((id) => hud.ordinances[id]).length;
  const total = Math.round(ordinanceMonthlyCost(hud.ordinances, hud.pop));
  return (
    <Modal title="City Ordinances" onClose={onClose} width={520}>
      <div className="ord-summary bevel-in">
        <span className="ord-summary-count">{enacted} of {ORDINANCE_ORDER.length} enacted</span>
        <span className="ord-summary-note">Costs scale with population · effects apply immediately</span>
        <span className={`ord-summary-total ${total > 0 ? 'neg' : 'pos'}`}>
          {total > 0 ? `−§${total.toLocaleString('en-US')}/mo` : total < 0 ? `+§${Math.abs(total).toLocaleString('en-US')}/mo` : '§0/mo'}
        </span>
      </div>
      <ul className="ord-list">
        {ORDINANCE_ORDER.map((id) => {
          const d = ORDINANCES[id];
          const locked = !hud.godMode && d.year > hud.year;
          const on = hud.ordinances[id];
          const c = Math.round(d.costBase + d.costPerPop * hud.pop);
          return (
            <li key={id} className={`ord-row ${on ? 'on' : ''} ${locked ? 'lockedrow' : ''}`}>
              <span className="ord-ico">{d.icon}</span>
              <div className="ord-info">
                <span className="ord-name">{d.name}</span>
                <span className="ord-blurb">{d.blurb}</span>
              </div>
              {locked ? (
                <span className="ord-year">🔒 {d.year}</span>
              ) : (
                <span className={`ord-cost ${c < 0 ? 'pos' : ''}`}>{c > 0 ? `−§${c}/mo` : c < 0 ? `+§${Math.abs(c)}/mo` : 'free'}</span>
              )}
              <label className={`switch ${locked ? 'disabled' : ''}`}>
                <input type="checkbox" checked={on} disabled={locked} onChange={() => store.toggleOrdinance(id)} />
                <span className="knob" />
              </label>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
