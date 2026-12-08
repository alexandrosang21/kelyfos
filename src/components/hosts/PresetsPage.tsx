import { useState } from "react";

import { openPresetTerminal } from "../../lib/openPreset";
import type { Preset } from "../../lib/types";
import { useConnectionsStore } from "../../stores/connections";
import { usePresetsStore } from "../../stores/presets";
import { PlusIcon } from "../common/icons";
import { PresetDialog } from "../dialogs/PresetDialog";

/**
 * Presets, as a hosts page (it was a dialog). The common case, commands a
 * host runs on login, is the host's own startup commands; a preset is for
 * the rarer recipe (a second way into the same host, a local shell set up a
 * certain way). Each host's presets are also in its right-click menu, and
 * every preset is in Ctrl+P.
 */
export function PresetsPage() {
  const presets = usePresetsStore((s) => s.presets);
  const remove = usePresetsStore((s) => s.remove);
  const duplicate = usePresetsStore((s) => s.duplicate);
  const connections = useConnectionsStore((s) => s.connections);
  const [editing, setEditing] = useState<Preset | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const hostName = (p: Preset) =>
    p.connectionId ? connections.find((c) => c.id === p.connectionId)?.name ?? "A deleted host" : "This computer";

  const sorted = [...presets].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <h2>Presets</h2>
      <p className="hosts-page-lede">
        A preset opens a terminal set up a certain way. For commands a host should run every time
        it opens, use the host's own startup commands instead (Edit host, then Startup commands).
      </p>
      <div className="hosts-home-bar">
        <button className="btn" onClick={() => setCreating(true)}>
          <PlusIcon size={14} />
          New preset
        </button>
      </div>

      {sorted.length === 0 ? (
        <p className="hosts-home-none">No presets.</p>
      ) : (
        <div className="preset-list">
          {sorted.map((p) => (
            <div key={p.id} className="preset-row">
              <div className="host-text">
                <span className="item-name">{p.name}</span>
                <span className="host-address">{hostName(p)}</span>
              </div>
              {deleting === p.id ? (
                <div className="form-inline">
                  <button
                    className="btn danger"
                    onClick={() => {
                      remove(p.id).catch(() => {});
                      setDeleting(null);
                    }}
                  >
                    Delete
                  </button>
                  <button className="btn" onClick={() => setDeleting(null)}>
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="form-inline">
                  <button className="btn" onClick={() => openPresetTerminal(p).catch(() => {})}>
                    Open
                  </button>
                  <button className="btn" onClick={() => setEditing(p)}>
                    Edit
                  </button>
                  <button className="btn" onClick={() => duplicate(p.id)}>
                    Duplicate
                  </button>
                  <button className="btn ghost" onClick={() => setDeleting(p.id)}>
                    Delete
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {(creating || editing) && (
        <PresetDialog
          preset={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
        />
      )}
    </>
  );
}
