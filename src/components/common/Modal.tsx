import { ReactNode, useEffect, useRef } from "react";

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
  /**
   * Docked to the right edge at full height, over a lighter scrim, so what is
   * behind it stays readable. For editors of something listed in the sidebar,
   * where seeing the list is part of filling the form in.
   */
  side?: boolean;
}

/**
 * Open modals and docked panels, oldest first. Escape closes only the newest:
 * a confirm opened from a dialog is dismissed on its own, and the dialog under
 * it stays.
 */
const stack: symbol[] = [];

/** Close on Escape, but only while this is the newest layer open. */
export function useEscapeLayer(title: string, onClose: () => void) {
  // The latest onClose, without re-registering the key handler on each render.
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const id = Symbol(title);
    stack.push(id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || stack[stack.length - 1] !== id) return;
      // A select or a tags field open inside the dialog closes itself first.
      if (e.defaultPrevented) return;
      e.preventDefault();
      close.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      stack.splice(stack.indexOf(id), 1);
    };
  }, [title]);
}

export function Modal({ title, onClose, children, footer, width, side }: Props) {
  const sizing = width ? (side ? { width } : { minWidth: width }) : undefined;
  useEscapeLayer(title, onClose);

  return (
    <div
      className={`modal-backdrop${side ? " side" : ""}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`modal${side ? " side" : ""}`}
        style={sizing}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <ModalHeader title={title} onClose={onClose} />
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

function ModalHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="modal-header">
      <span>{title}</span>
      <button className="icon-btn" onClick={onClose} aria-label="Close">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  );
}

/**
 * A form docked beside the page it edits, as a column of that page rather
 * than a layer over it: no scrim, and the page stays usable, so the list being
 * edited can be read and clicked while the form is open. Same header, body and
 * footer as a modal, and the same Escape.
 */
export function DockPanel({ title, onClose, children, footer, width = 420 }: Props) {
  useEscapeLayer(title, onClose);
  return (
    <aside className="dock-panel" style={{ width }} aria-label={title}>
      <ModalHeader title={title} onClose={onClose} />
      <div className="modal-body">{children}</div>
      {footer && <div className="modal-footer">{footer}</div>}
    </aside>
  );
}
