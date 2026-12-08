import type { ReactNode } from "react";

/**
 * The pieces every Settings page is built from, so that a page is a list of
 * named groups and each setting reads the same way: what it is and what it
 * does on the left, the control on the right. Pages used to be free-form
 * stacks of labels, hints and buttons of three different heights.
 */

/** A titled block of settings: the heading, then the rows in one box. */
export function SettingsGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="settings-group">
      {title && <h3>{title}</h3>}
      <div className="settings-box">{children}</div>
    </section>
  );
}

/**
 * One setting. `stack` puts the control under the text instead of beside it,
 * for controls that need the width: a path, a list, a consent text.
 */
export function SettingRow({
  label,
  hint,
  htmlFor,
  stack,
  children,
}: {
  label?: ReactNode;
  hint?: ReactNode;
  htmlFor?: string;
  stack?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={`setting${stack ? " stack" : ""}`}>
      {(label || hint) && (
        <div className="setting-text">
          {label &&
            (htmlFor ? (
              <label className="setting-label" htmlFor={htmlFor}>
                {label}
              </label>
            ) : (
              <div className="setting-label">{label}</div>
            ))}
          {hint && <div className="setting-hint">{hint}</div>}
        </div>
      )}
      {children !== undefined && <div className="setting-control">{children}</div>}
    </div>
  );
}

/** The on/off switch every page uses. Labelled by the row it sits in. */
export function Switch({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  /** Read by screen readers; the row's visible label says the same. */
  label: string;
}) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`switch${on ? " on" : ""}`}
      onClick={() => onChange(!on)}
    >
      <span className="switch-knob" />
    </button>
  );
}

/** A state stated in words beside a dot, for facts rather than choices. */
export function StatusText({ tone, children }: { tone: "good" | "warn" | "bad" | "muted"; children: ReactNode }) {
  return <span className={`status-text ${tone}`}>{children}</span>;
}
