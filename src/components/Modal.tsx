import type { ReactNode } from 'react';
export function Modal({ title, onClose, children, width = 380 }: { title: string; onClose: () => void; children: ReactNode; width?: number }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal bevel" style={{ width }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-titlebar">
          <span>{title}</span>
          <span className="modal-close" onClick={onClose}>✕</span>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
