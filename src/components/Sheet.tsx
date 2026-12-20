import { X } from 'lucide-react';
import { createContext, useContext, useEffect, useId, useRef, type PropsWithChildren } from 'react';

const DismissContext = createContext<(() => void) | null>(null);
export function useSheetDismiss(fallback: () => void) {
  return useContext(DismissContext) ?? fallback;
}

export function Sheet({
  title,
  onClose,
  children,
  registry = false,
  busy = false,
  protectChanges = true
}: PropsWithChildren<{
  title: string;
  onClose: () => void;
  registry?: boolean;
  busy?: boolean;
  protectChanges?: boolean;
}>) {
  const ref = useRef<HTMLDialogElement>(null);
  const dirty = useRef(false);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
  const close = () => {
    if (busy) return;
    if (protectChanges && dirty.current && !window.confirm('Discard unsaved changes?')) return;
    onClose();
  };
  return (
    <dialog
      ref={ref}
      className="sheet-dialog"
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div
        className="sheet-backdrop"
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <section
          className={'sheet' + (registry ? ' registry-sheet' : '')}
          onChangeCapture={() => {
            dirty.current = true;
          }}
          onClickCapture={(event) => {
            if (event.target instanceof Element && event.target.closest('[data-sheet-dismiss]')) {
              event.preventDefault();
              event.stopPropagation();
              close();
              return;
            }
            if (
              event.target instanceof Element &&
              event.target.closest('[aria-pressed], [data-dirties-sheet]')
            )
              dirty.current = true;
          }}
        >
          <header className="sheet-header">
            <h2 id={id}>{title}</h2>
            <button
              type="button"
              className="icon-button pressable"
              disabled={busy}
              aria-label="Close"
              onClick={close}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </header>
          <div className="sheet-body">
            <DismissContext.Provider value={close}>{children}</DismissContext.Provider>
          </div>
        </section>
      </div>
    </dialog>
  );
}
