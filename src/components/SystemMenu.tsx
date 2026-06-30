import { useRef, useState } from 'react';
import { useGameStore } from '../game/context';
import { MAP_SIZES } from '../game/constants';
import { deleteSlot, downloadSave, listSaves, loadFromSlot, parseSaveFile, saveToSlot, type SaveSlot } from '../game/save';
import { Modal } from './Modal';
function formatDate(ts: number): string {
  if (!ts) return '';
  return new Date(ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export function SystemMenu({ onClose }: { onClose: () => void }) {
  const store = useGameStore();
  const [name, setName] = useState('My City');
  const [slots, setSlots] = useState<SaveSlot[]>(() => listSaves());
  const [error, setError] = useState<string | null>(null);
  const [size, setSize] = useState<number>(store.map.length);
  const fileRef = useRef<HTMLInputElement>(null);
  const refresh = () => setSlots(listSaves());
  const handleSave = () => {
    setError(null);
    const slotName = name.trim() || 'My City';
    try { saveToSlot(slotName, store.exportSave(slotName)); refresh(); }
    catch { setError('Could not save (browser storage unavailable).'); }
  };
  const handleLoad = (key: string) => {
    setError(null);
    try { store.loadSave(loadFromSlot(key)); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Load failed.'); }
  };
  const handleDelete = (key: string) => { deleteSlot(key); refresh(); };
  const handleExport = () => { downloadSave(store.exportSave(name.trim() || 'My City'), `${(name.trim() || 'city')}.city.json`); };
  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    file.text().then((text) => { store.loadSave(parseSaveFile(text)); onClose(); })
      .catch((err) => setError(err instanceof Error ? err.message : 'Import failed.'));
    e.target.value = '';
  };
  const handleNewCity = () => { if (confirm(`Start a new ${MAP_SIZES.find((s) => s.n === size)?.label ?? size + '×' + size} city? Unsaved progress will be lost.`)) { store.newCity(undefined, size); onClose(); } };
  return (
    <Modal title="City Files" onClose={onClose} width={400}>
      <div className="menu-row">
        <input className="menu-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="City name" maxLength={28} />
        <button className="menu-btn" onClick={handleSave}>Save</button>
      </div>
      <div className="menu-section-title">Saved cities</div>
      {slots.length === 0 ? (
        <p className="menu-empty">No saved cities yet. Name your city and hit Save.</p>
      ) : (
        <ul className="slot-list">
          {slots.map((slot) => (
            <li key={slot.key} className="slot bevel-in">
              <div className="slot-info">
                <span className="slot-name">{slot.name}</span>
                <span className="slot-meta">Year {slot.year} · §{slot.funds.toLocaleString()} · {formatDate(slot.ts)}</span>
              </div>
              <div className="slot-actions">
                <button className="menu-btn small" onClick={() => handleLoad(slot.key)}>Load</button>
                <button className="menu-btn small danger" onClick={() => handleDelete(slot.key)}>✕</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="menu-section-title">File &amp; reset</div>
      <div className="menu-row wrap">
        <button className="menu-btn" onClick={handleExport}>Export to file</button>
        <button className="menu-btn" onClick={() => fileRef.current?.click()}>Import from file</button>
        <select className="menu-input" style={{ flex: '0 0 auto', width: 'auto' }} value={size} onChange={(e) => setSize(Number(e.target.value))} title="Map size for a new city">
          {MAP_SIZES.map((s) => (
            <option key={s.n} value={s.n}>{s.label} ({s.n}×{s.n})</option>
          ))}
        </select>
        <button className="menu-btn danger" onClick={handleNewCity}>New city</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={handleImportFile} />
      </div>
      {error && <p className="menu-error">{error}</p>}
    </Modal>
  );
}
