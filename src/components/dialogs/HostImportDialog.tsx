import { useEffect, useMemo, useRef, useState } from "react";

import {
  fromCsv,
  fromKelyfosFile,
  fromPutty,
  sameHost,
  startupCommands,
  type CsvImport,
  type ImportCandidate,
} from "../../lib/hostImport";
import { noAutoAssist } from "../../lib/inputProps";
import { ipc } from "../../lib/ipc";
import { findSavedHost } from "../../lib/openConnection";
import type { Connection } from "../../lib/types";
import { emptyConnection, useConnectionsStore } from "../../stores/connections";
import { Modal } from "../common/Modal";

interface Props {
  source: "putty" | "csv" | "kelyfos";
  onClose: () => void;
}

/**
 * The saved host a row already is, if any. A row from a Kelyfos file must
 * match on key and jump host too (sameHost): it stands in for that row in
 * other hosts' jump references, so an address alone could re-route them.
 */
function matchSaved(c: ImportCandidate, username: string, saved: Connection[], fileHosts: Connection[]) {
  if (c.full) {
    const file = { ...c.full, username };
    return saved.find((s) => sameHost(s, saved, file, fileHosts));
  }
  return findSavedHost({ host: c.host, port: c.port, username }, saved);
}

const TITLES: Record<Props["source"], string> = {
  putty: "Import from PuTTY",
  csv: "Import from a CSV file",
  kelyfos: "Import from a Kelyfos hosts file",
};

const FIELD_LABELS: Record<string, string> = {
  name: "name",
  host: "address",
  port: "port",
  username: "user",
  folder: "folder",
  tags: "tags",
  protocol: "protocol",
};

/**
 * Hosts from PuTTY or a CSV file (lib/hostImport), shown before anything is
 * saved, the way Import from ssh config works: nothing goes in until the
 * user has seen the list and pressed the button, and only what they left
 * ticked. Passwords are never imported.
 */
export function HostImportDialog({ source, onClose }: Props) {
  const connections = useConnectionsStore((s) => s.connections);
  const save = useConnectionsStore((s) => s.save);
  const [candidates, setCandidates] = useState<ImportCandidate[] | null>(null);
  const [csv, setCsv] = useState<CsvImport | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [fallbackUser, setFallbackUser] = useState("");
  const [folder, setFolder] = useState(source === "putty" ? "PuTTY" : "");
  const [importing, setImporting] = useState(false);
  const [failures, setFailures] = useState<Record<string, string>>({});
  const fileInput = useRef<HTMLInputElement>(null);

  const offer = (list: ImportCandidate[]) => {
    setCandidates(list);
    const saved = useConnectionsStore.getState().connections;
    const fileHosts = list.flatMap((c) => (c.full ? [c.full] : []));
    setSelected(
      new Set(list.filter((c) => !(c.username && matchSaved(c, c.username, saved, fileHosts))).map((c) => c.key)),
    );
  };

  useEffect(() => {
    if (source !== "putty") return;
    ipc
      .puttySessions()
      .then((s) => offer(fromPutty(s)))
      .catch((e) => setError(String(e)));
  }, [source]);

  const readFile = async (file: File) => {
    setError("");
    setCsv(null);
    setCandidates(null);
    const text = await file.text();
    if (source === "kelyfos") {
      const result = fromKelyfosFile(text);
      if ("error" in result) setError(result.error);
      else offer(result.candidates);
      return;
    }
    const result = fromCsv(text);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setCsv(result);
    offer(result.candidates);
  };

  const rows = useMemo(() => {
    const fileHosts = (candidates ?? []).flatMap((c) => (c.full ? [c.full] : []));
    return (candidates ?? []).map((c) => {
      const username = c.username ?? (fallbackUser.trim() || null);
      const saved = username ? matchSaved(c, username, connections, fileHosts) : undefined;
      return { c, username, saved };
    });
  }, [candidates, fallbackUser, connections]);

  // The jump hosts a ticked host from a Kelyfos file goes through, and theirs:
  // imported with it whether ticked or not, as Export pulls them in, since
  // without them it would quietly connect directly. One already saved here
  // ends the walk: the reference goes to that one.
  const required = useMemo(() => {
    const byFileId = new Map(rows.flatMap((r) => (r.c.full ? [[r.c.full.id, r] as const] : [])));
    const out = new Set<string>();
    for (const r of rows) {
      if (!r.c.full || !r.username || r.saved || !selected.has(r.c.key)) continue;
      let jump = r.c.full.jumpHostId ? byFileId.get(r.c.full.jumpHostId) : undefined;
      while (jump && !jump.saved && jump.username && !out.has(jump.c.key) && jump !== r) {
        out.add(jump.c.key);
        jump = jump.c.full?.jumpHostId ? byFileId.get(jump.c.full.jumpHostId) : undefined;
      }
    }
    return out;
  }, [rows, selected]);

  const toggle = (key: string) => {
    const next = new Set(selected);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setSelected(next);
  };

  const importable = rows.filter(
    (r) => r.username && !r.saved && (selected.has(r.c.key) || required.has(r.c.key)),
  );

  const runImport = async () => {
    setImporting(true);
    const failed: Record<string, string> = {};
    // Saved, but not as asked: said on the row, and not ticked again, since a
    // second run would save a second copy.
    const partly: Record<string, string> = {};
    // A file's host ids are the other computer's: each one maps to the host
    // it is here, a host already saved included, so a jump host reference can
    // be pointed at the right one once everything is in.
    const here = new Map<string, string>();
    const withJump: [ImportCandidate, Connection][] = [];
    for (const { c, saved } of rows) {
      if (c.full && saved) here.set(c.full.id, saved.id);
    }
    // One at a time, as the ssh config import does: the backend checks each
    // host, and one it refuses must not take the others down with it.
    for (const { c, username } of importable) {
      if (!username) continue;
      try {
        const base = c.full
          ? {
              ...emptyConnection(),
              description: c.full.description ?? "",
              authMethod: c.full.authMethod,
              forwards: c.full.forwards ?? [],
              startupTasks: c.full.startupTasks ?? [],
            }
          : { ...emptyConnection(), authMethod: c.keyPath ? ("key" as const) : ("password" as const) };
        const savedHere = await save({
          ...base,
          name: c.name,
          host: c.host,
          port: c.port,
          username,
          folder: c.folder || folder.trim(),
          tags: c.tags,
          keyPath: c.keyPath,
        });
        if (c.full) {
          here.set(c.full.id, savedHere.id);
          if (c.full.jumpHostId) withJump.push([c, savedHere]);
        }
      } catch (e) {
        failed[c.key] = String(e);
      }
    }
    // Then the jump hosts. One the file never had is left off, and that host
    // connects directly, as its row said and as Settings → Import does. One
    // the file had but that did not go in (the backend refused it) is said on
    // the dependent's row, so it does not quietly skip its bastion.
    const inFile = new Set(rows.flatMap((r) => (r.c.full ? [r.c.full.id] : [])));
    for (const [c, savedHere] of withJump) {
      const from = c.full!;
      const jump = from.jumpHostId ? here.get(from.jumpHostId) : undefined;
      if (!jump) {
        if (from.jumpHostId && inFile.has(from.jumpHostId)) {
          partly[c.key] = "Saved, but its jump host could not be imported, so for now it connects directly. Set one in Edit host.";
        }
        continue;
      }
      try {
        await save({ ...savedHere, jumpHostId: jump });
      } catch (e) {
        partly[c.key] = `Saved, but not its jump host: ${String(e)}`;
      }
    }
    setImporting(false);
    if (Object.keys(failed).length === 0 && Object.keys(partly).length === 0) {
      onClose();
      return;
    }
    setFailures({ ...partly, ...failed });
    setSelected(new Set(Object.keys(failed)));
  };

  const count = importable.length;
  const missingUser = rows.some((r) => !r.c.username);
  // Commands a ticked host would type on the server each time it connects:
  // importing them is running them, so the button says the user trusts it.
  const runsCommands = importable.some((r) => startupCommands(r.c).length > 0);

  return (
    <Modal
      title={TITLES[source]}
      onClose={onClose}
      width={560}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={count === 0 || importing} onClick={runImport}>
            {importing
              ? "Importing…"
              : `${runsCommands ? "I trust this file, import" : "Import"} ${count} host${count === 1 ? "" : "s"}`}
          </button>
        </>
      }
    >
      {source !== "putty" && (
        <>
          <span className="hint">
            {source === "csv"
              ? "A CSV export from Termius or another client. Columns are recognised by their header (Label or Name, Hostname or IP, Port, Username, Group, Tags). Passwords in the file are not imported."
              : "A file made with Export hosts on another computer, or a Kelyfos settings backup (only its hosts are taken here). Key files, jump hosts, port forwards and startup commands come with each host; passwords are never in it."}
          </span>
          <div className="form-inline" style={{ marginTop: 10 }}>
            <button className="btn" onClick={() => fileInput.current?.click()}>
              {source === "csv" ? "Choose a CSV file…" : "Choose a Kelyfos hosts file…"}
            </button>
            <input
              ref={fileInput}
              type="file"
              accept={source === "csv" ? ".csv,text/csv" : ".json,application/json"}
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) readFile(f);
                e.target.value = "";
              }}
            />
          </div>
        </>
      )}
      {source === "putty" && !candidates && !error && <span className="hint">Reading PuTTY's sessions…</span>}
      {source === "putty" && candidates?.length === 0 && (
        <span className="hint">PuTTY has no saved ssh sessions on this account.</span>
      )}
      {error && <div className="import-error" style={{ marginTop: 8 }}>{error}</div>}

      {csv && (
        <span className="hint" style={{ marginTop: 8 }}>
          Read{" "}
          {Object.entries(csv.understood)
            .filter(([f]) => f !== "password")
            .map(([f, h]) => `${FIELD_LABELS[f] ?? f} from "${h}"`)
            .join(", ")}
          .{csv.skipped > 0 && ` ${csv.skipped} row(s) skipped: not ssh, or no address.`}
          {csv.hadPasswords && " The file has passwords; they were left out."}
        </span>
      )}

      {rows.length > 0 && (
        <>
          <div className="import-list">
            {rows.map(({ c, username, saved }) => {
              const disabled = !username || Boolean(saved);
              const pulledIn = !disabled && !selected.has(c.key) && required.has(c.key);
              return (
                <label key={c.key} className={`import-row${disabled ? " disabled" : ""}`}>
                  <input
                    type="checkbox"
                    disabled={disabled || pulledIn}
                    checked={!disabled && (selected.has(c.key) || pulledIn)}
                    onChange={() => toggle(c.key)}
                  />
                  <span className="import-row-text">
                    <span className="import-row-name">{c.name}</span>
                    <span className="hint">
                      {username ? `${username}@` : ""}
                      {c.host}
                      {c.port !== 22 ? `:${c.port}` : ""}
                      {!username && " · no user (set one below)"}
                      {c.folder && ` · ${c.folder}`}
                      {c.tags.length > 0 && ` · ${c.tags.join(", ")}`}
                      {saved && ` · already saved as ${saved.name}`}
                      {pulledIn && " · included: a ticked host connects through it"}
                    </span>
                    {c.keyPath && c.full && <span className="hint">Key file: {c.keyPath}</span>}
                    {c.note && <span className="hint">{c.note}</span>}
                    {startupCommands(c).length > 0 && (
                      <span className="import-commands">
                        <span className="hint">Types on the server each time it connects:</span>
                        {startupCommands(c).map((cmd, i) => (
                          <code key={i} className="preview-command">{cmd}</code>
                        ))}
                      </span>
                    )}
                    {failures[c.key] && <span className="import-error">{failures[c.key]}</span>}
                  </span>
                </label>
              );
            })}
          </div>
          {missingUser && (
            <div className="form-row">
              <label htmlFor="import-user">User for hosts without one</label>
              <input
                {...noAutoAssist}
                id="import-user"
                value={fallbackUser}
                placeholder="e.g. deploy"
                onChange={(e) => setFallbackUser(e.target.value)}
              />
            </div>
          )}
          <div className="form-row">
            <label htmlFor="import-folder">Folder for hosts without one (optional)</label>
            <input {...noAutoAssist} id="import-folder" value={folder} onChange={(e) => setFolder(e.target.value)} />
          </div>
        </>
      )}
    </Modal>
  );
}
