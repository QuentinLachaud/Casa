import { X } from 'lucide-react';
import type { PropsWithChildren } from 'react';

export function Sheet({
  title,
  onClose,
  children
}: PropsWithChildren<{ title: string; onClose: () => void }>) {
  return (
    <div
      className="sheet-backdrop"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <header className="sheet-header">
          <h2 id="sheet-title">{title}</h2>
          <button
            className="icon-button pressable"
            type="button"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
      </section>
    </div>
  );
}
