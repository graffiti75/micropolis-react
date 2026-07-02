import { MAX_TAX, MIN_TAX } from '../game/constants';
import { useGameStore, useHud } from '../game/context';
import type { ZoneType } from '../game/types';
import { Modal } from './Modal';
const fmt = (n: number) => '§' + n.toLocaleString('en-US');
const ZONES: Array<{ id: ZoneType; label: string; cls: string }> = [
  { id: 'R', label: 'Residential', cls: 'r' },
  { id: 'C', label: 'Commercial', cls: 'c' },
  { id: 'I', label: 'Industrial', cls: 'i' },
];
export function BudgetWindow({ onClose }: { onClose: () => void }) {
  useHud();
  const store = useGameStore();
  const report = store.getBudgetReport();
  return (
    <Modal title="City Budget" onClose={onClose} width={420}>
      <div className="budget-funds">
        Treasury <strong style={{ color: report.funds < 0 ? 'var(--danger)' : 'var(--amber)' }}>{fmt(report.funds)}</strong>
      </div>
      <div className="budget-section-title">Tax rates &amp; income</div>
      <table className="budget-table"><tbody>
        {ZONES.map((z) => (
          <tr key={z.id}>
            <td className={`tax-label ${z.cls}`}>{z.label}</td>
            <td className="tax-slider">
              <input type="range" min={MIN_TAX} max={MAX_TAX} step={1} value={report.taxRates[z.id]} onChange={(e) => store.setTaxRate(z.id, Number(e.target.value))} />
            </td>
            <td className="tax-pct">{report.taxRates[z.id]}%</td>
            <td className="budget-amt pos">{fmt(report.income[z.id])}</td>
          </tr>
        ))}
        <tr className="budget-total"><td colSpan={3}>Total income</td><td className="budget-amt pos">{fmt(report.income.total)}</td></tr>
      </tbody></table>
      <div className="budget-section-title">Monthly expenses</div>
      <table className="budget-table"><tbody>
        <tr><td colSpan={3}>Roads</td><td className="budget-amt neg">{fmt(report.expense.roads)}</td></tr>
        <tr><td colSpan={3}>Power lines</td><td className="budget-amt neg">{fmt(report.expense.wires)}</td></tr>
        <tr><td colSpan={3}>Water pipes</td><td className="budget-amt neg">{fmt(report.expense.pipes)}</td></tr>
        <tr><td colSpan={3}>Subway lines</td><td className="budget-amt neg">{fmt(report.expense.subway)}</td></tr>
        <tr><td colSpan={3}>Subway stations</td><td className="budget-amt neg">{fmt(report.expense.stations)}</td></tr>
        <tr><td colSpan={3}>Parks</td><td className="budget-amt neg">{fmt(report.expense.parks)}</td></tr>
        <tr><td colSpan={3}>Power plants</td><td className="budget-amt neg">{fmt(report.expense.plants)}</td></tr>
        <tr><td colSpan={3}>Water pumps</td><td className="budget-amt neg">{fmt(report.expense.pumps)}</td></tr>
        <tr><td colSpan={3}>Waste</td><td className="budget-amt neg">{fmt(report.expense.waste)}</td></tr>
        <tr><td colSpan={3}>Civic services</td><td className="budget-amt neg">{fmt(report.expense.civic)}</td></tr>
        <tr><td colSpan={3}>Ordinances</td><td className={report.expense.ordinances < 0 ? 'budget-amt pos' : 'budget-amt neg'}>{fmt(report.expense.ordinances)}</td></tr>
        <tr><td colSpan={3}>Neighbor deals</td><td className={report.expense.neighbors < 0 ? 'budget-amt pos' : 'budget-amt neg'}>{fmt(report.expense.neighbors)}</td></tr>
        <tr className="budget-total"><td colSpan={3}>Total expenses</td><td className="budget-amt neg">{fmt(report.expense.total)}</td></tr>
      </tbody></table>
      <div className="budget-net">
        Projected monthly balance
        <strong style={{ color: report.net < 0 ? 'var(--danger)' : 'var(--ok)' }}>{report.net >= 0 ? '+' : '−'}{fmt(Math.abs(report.net))}</strong>
      </div>
      <p className="budget-hint">Higher taxes raise income but cool demand. Below {9}% encourages growth.</p>
    </Modal>
  );
}
