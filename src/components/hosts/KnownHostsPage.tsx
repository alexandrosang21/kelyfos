import { useCallback, useEffect, useMemo, useState } from "react";

import { ipc } from "../../lib/ipc";
import { noAutoAssist } from "../../lib/inputProps";
import type { KnownHostsFile } from "../../lib/types";
import { useShellStore } from "../../stores/shell";
import { SearchIcon } from "../common/icons";

/**
 * ~/.ssh/known_hosts without a text editor (modules/known_hosts): every key
 * OpenSSH has accepted, with the fingerprint as ssh prints it, and the means
 * to remove the ones that are stale. The usual reason to be here is a server
 * that was rebuilt: ssh refuses it ("REMOTE HOST IDENTIFICATION HAS
 * CHANGED") until its old key is gone. A host's "Host key…" opens it on that
 * host's keys (shell store `knownHostsFocus`).
 *
 * It was a dialog; it is a hosts page now, as Termius has one, since the file
 * belongs to every host rather than to one.
 */
export function KnownHostsPage() {
  const focus = useShellStore((s) => s.knownHostsFocus);
  const [file, setFile] = useState<KnownHostsFile | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState(focus?.host ?? "");
  /** Lines ssh-keygen -F matched for the query, which catches hashed names. */
  const [found, setFound] = useState<number[] | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  const load = useCallback(async () => {
    try {
      setFile(await ipc.knownHostsList());
      setError("");
    } catch (e) {
      setError(String(e));
    }
  }, []);

  const lookUp = useCallback(async (host: string, port: number) => {
    try {
      const lines = await ipc.knownHostsFind(host, port);
      setFound(lines);
      return lines;
    } catch (e) {
      setError(String(e));
      return [];
    }
  }, []);

  useEffect(() => {
    if (focus) setQuery(focus.host);
    load().then(async () => {
      if (focus) setSelected(new Set(await lookUp(focus.host, focus.port)));
    });
  }, [load, lookUp, focus]);

  const q = query.trim().toLowerCase();
  const rows = useMemo(() => {
    const entries = file?.entries ?? [];
    if (!q) return entries;
    return entries.filter(
      (e) =>
        found?.includes(e.line) ||
        e.hosts.some((h) => h.toLowerCase().includes(q)) ||
        e.fingerprint.toLowerCase().includes(q),
    );
  }, [file, q, found]);

  const hashedCount = file?.entries.filter((e) => e.hashed).length ?? 0;

  const toggle = (line: number) => {
    const next = new Set(selected);
    if (next.has(line)) next.delete(line);
    else next.add(line);
    setSelected(next);
    setConfirming(false);
  };

  const remove = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const lines = file.entries.filter((e) => selected.has(e.line)).map((e) => ({ line: e.line, text: e.text }));
      const n = await ipc.knownHostsRemove(lines);
      setDone(`Removed ${n} key${n === 1 ? "" : "s"}. The previous file is kept as known_hosts.old.`);
      setSelected(new Set());
      setFound(null);
      await load();
    } catch (e) {
      setError(String(e));
      await load();
    }
    setConfirming(false);
    setBusy(false);
  };

  /** "host" or "host:2222" → ssh-keygen -F for it. */
  const findTyped = () => {
    const m = query.trim().match(/^\[?([^\]\s]+?)\]?(?::(\d+))?$/);
    if (m) lookUp(m[1], m[2] ? Number(m[2]) : 22);
  };

  return (
    <>
      <h2>Known hosts</h2>
      <p className="hosts-page-lede">
        The keys ssh has accepted, from {file?.path ?? "~/.ssh/known_hosts"}. Remove a host's old
        key when its server was rebuilt and ssh refuses it; the next connection asks you to accept
        the new one.
      </p>

      <div className="hosts-home-bar">
        <div className="hosts-search">
          <SearchIcon size={15} />
          <input
            {...noAutoAssist}
            value={query}
            placeholder="Filter by host or fingerprint"
            aria-label="Filter known hosts"
            onChange={(e) => {
              setQuery(e.target.value);
              setFound(null);
            }}
            onKeyDown={(e) => e.key === "Enter" && findTyped()}
          />
          {hashedCount > 0 && (
            <button
              className="btn small"
              disabled={!q}
              onClick={findTyped}
              title="Ask OpenSSH which lines are this host's, hashed names included"
            >
              Find host
            </button>
          )}
        </div>
        {confirming ? (
          <>
            <button className="btn" onClick={() => setConfirming(false)}>
              Cancel
            </button>
            <button className="btn danger" disabled={busy} onClick={remove}>
              {busy ? "Removing…" : `Remove ${selected.size} key${selected.size === 1 ? "" : "s"}`}
            </button>
          </>
        ) : (
          <button className="btn" disabled={!selected.size} onClick={() => setConfirming(true)}>
            Remove selected…
          </button>
        )}
      </div>

      {confirming && (
        <div className="known-hosts-warning">
          ssh will ask about these hosts again on the next connection, and you should compare the
          fingerprint it shows before saying yes.
        </div>
      )}
      {hashedCount > 0 && (
        <span className="hint">
          {hashedCount} name{hashedCount === 1 ? " is" : "s are"} hashed and cannot be read. Type a
          host (or host:port) and press Find host to see which are its.
        </span>
      )}
      {error && <div className="import-error">{error}</div>}
      {done && <div className="hint">{done}</div>}
      {file && !file.exists && <p className="hosts-home-none">There is no known_hosts file yet.</p>}
      {file && file.exists && rows.length === 0 && (
        <p className="hosts-home-none">{q ? "No key matches." : "No keys."}</p>
      )}

      {rows.length > 0 && (
        <div className="import-list known-hosts-list">
          {rows.map((e) => (
            <label key={e.line} className="import-row known-host-row">
              <input type="checkbox" checked={selected.has(e.line)} onChange={() => toggle(e.line)} />
              <span className="import-row-text">
                <span className="import-row-name">
                  {e.hashed ? <em className="known-host-hashed">Hashed name</em> : e.hosts.join(", ")}
                  {e.marker && <span className="known-host-marker">{e.marker.slice(1)}</span>}
                </span>
                <span className="hint known-host-key">
                  {e.keyType} · {e.fingerprint} · line {e.line}
                </span>
              </span>
            </label>
          ))}
        </div>
      )}
      {file && file.skipped > 0 && (
        <span className="hint">{file.skipped} line(s) could not be read and are left as they are.</span>
      )}
    </>
  );
}
