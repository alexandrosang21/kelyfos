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
 * Open modals, oldest first. Escape closes only the newest: a confirm opened
 * from a dialog is dismissed on its own, and the dialog under it stays.
 */
const stack: symbol[] = [];

export function Modal({ title, onClose, children, footer, width, side }: Props) {
  const sizing = width ? (side ? { width } : { minWidth: width }) : undefined;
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
        <div className="modal-header">
          <span>{title}</span>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}
