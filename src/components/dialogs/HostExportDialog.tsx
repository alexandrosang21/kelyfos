import { useMemo, useState } from "react";
import { save as saveFileDialog } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";

import {
  EXPORT_FORMATS,
  FORMAT_NOTES,
  toCsv,
  toKelyfosFile,
  toSshConfig,
  withJumpHosts,
  type ExportFormat,
} from "../../lib/hostExport";
import { hostLine } from "../../lib/hosts";
import { useConnectionsStore } from "../../stores/connections";
import { Modal } from "../common/Modal";
import { Select } from "../common/Select";

interface Props {
  onClose: () => void;
}

/**
 * Saved hosts to a file, for another computer or another app (lib/hostExport
 * has the formats). Every host is ticked to begin with; the jump hosts the
 * ticked ones go through come along whether ticked or not, since without
 * them those hosts could not be reached, and the dialog says which.
 */
export function HostExportDialog({ onClose }: Props) {
  const connections = useConnectionsStore((s) => s.connections);
  const [format, setFormat] = useState<ExportFormat>("kelyfos");
  const [selected, setSelected] = useState<Set<string>>(() => new Set(connections.map((c) => c.id)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // By folder, then name: the order the hosts page shows them in.
  const sorted = useMemo(
    () =>
      [...connections].sort(
        (a, b) => (a.folder || "￿").localeCompare(b.folder || "￿") || a.name.localeCompare(b.name)
      ),
    [connections]
  );
  const chosen = sorted.filter((c) => selected.has(c.id));
  // A CSV row has no jump host column, so nothing is added for one.
  const { hosts, added } =
    format === "csv" ? { hosts: chosen, added: [] } : withJumpHosts(chosen, connections);
  const withPasswords = hosts.filter((c) => c.authMethod === "password").length;

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const run = async () => {
    setError("");
    const kind = EXPORT_FORMATS.find((f) => f.value === format)!;
    const text =
      format === "kelyfos" ? toKelyfosFile(hosts) : format === "csv" ? toCsv(hosts) : toSshConfig(hosts, connections);
    try {
      setBusy(true);
      const path = await saveFileDialog({
        defaultPath: `kelyfos-hosts.${kind.extension}`,
        filters: [{ name: kind.filter, extensions: [kind.extension] }],
      });
      if (!path) return;
      await writeTextFile(path, text);
      onClose();
    } catch (e) {
      setError(`Could not save the file: ${String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Export hosts"
      onClose={onClose}
      width={560}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={hosts.length === 0 || busy} onClick={run}>
            {busy ? "Saving…" : `Export ${hosts.length} host${hosts.length === 1 ? "" : "s"}…`}
          </button>
        </>
      }
    >
      <div className="form-row">
        <label>Format</label>
        <Select
          value={format}
          options={EXPORT_FORMATS.map((f) => ({ value: f.value, label: f.label }))}
          onChange={(v) => setFormat(v as ExportFormat)}
        />
      </div>
      <span className="hint">{FORMAT_NOTES[format]}</span>
      {format === "ssh-config" && (
        <span className="hint" style={{ marginTop: 6 }}>
          Use it with <code>ssh -F file</code>, or add <code>Include file</code> at the top of
          your own ~/.ssh/config.
        </span>
      )}
      <span className="hint" style={{ marginTop: 6 }}>
        Passwords are never exported: they stay in this computer's keychain.
        {withPasswords > 0 &&
          ` ${withPasswords} of these host${withPasswords === 1 ? " signs" : "s sign"} in with one, which you will type again there.`}
      </span>

      {sorted.length === 0 ? (
        <span className="hint" style={{ marginTop: 10 }}>There are no saved hosts to export.</span>
      ) : (
        <>
          <div className="form-inline" style={{ marginTop: 10 }}>
            <button className="btn" onClick={() => setSelected(new Set(connections.map((c) => c.id)))}>
              All
            </button>
            <button className="btn" onClick={() => setSelected(new Set())}>
              None
            </button>
          </div>
          <div className="import-list">
            {sorted.map((c) => {
              const pulledIn = added.some((a) => a.id === c.id);
              return (
                <label key={c.id} className="import-row">
                  <input
                    type="checkbox"
                    checked={selected.has(c.id) || pulledIn}
                    disabled={pulledIn}
                    onChange={() => toggle(c.id)}
                  />
                  <span className="import-row-text">
                    <span className="import-row-name">{c.name}</span>
                    <span className="hint">
                      {hostLine(c, connections)}
                      {c.folder && ` · ${c.folder}`}
                      {pulledIn && " · included: a ticked host connects through it"}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </>
      )}
      {error && <div className="import-error" style={{ marginTop: 8 }}>{error}</div>}
    </Modal>
  );
}
