import { useEffect, useMemo, useState } from "react";

import { typedAddress } from "../../lib/address";
import { forwardLabel, groupByFolder, hostAddress, hostInitial, hostLine } from "../../lib/hosts";
import { ipc } from "../../lib/ipc";
import { findSavedHost, goToConnection, openHostFiles, quickConnect } from "../../lib/openConnection";
import { tagColor } from "../../lib/tags";
import { noAutoAssist } from "../../lib/inputProps";
import type { Connection } from "../../lib/types";
import { useConnectionsStore } from "../../stores/connections";
import { useSettingsStore } from "../../stores/settings";
import { useShellStore } from "../../stores/shell";
import { FolderIcon, PencilIcon, PlusIcon, SearchIcon } from "../common/icons";
import { SshConfigImportDialog } from "../dialogs/SshConfigImportDialog";
import { useHostMenu, useOpenHosts } from "./hostMenu";

/**
 * The first of hosts mode's pages (HostsPages), and the one most people
 * will live in: every host as a card, by folder, as Termius shows its vault,
 * and a field that finds one or connects to a typed address. The host form
 * docks beside it (HostsPages), so the whole list stays in view while a host
 * is added or edited, and a new one is drawn here as it is typed.
 */
export function HostsHome() {
  const connections = useConnectionsStore((s) => s.connections);
  const tagColors = useSettingsStore((s) => s.tagColors);
  const editor = useShellStore((s) => s.hostEditor);
  const draft = useShellStore((s) => s.hostDraft);
  const editHost = useShellStore((s) => s.editHost);
  const hostMenu = useHostMenu();
  const openHosts = useOpenHosts();

  const [query, setQuery] = useState("");
  const [importing, setImporting] = useState(false);
  const [connectError, setConnectError] = useState("");
  const firstRun = connections.length === 0;

  // On a first run the ssh config is where the user's servers most likely
  // already are, so it is looked at up front: with hosts in it, importing
  // them becomes the first choice. Reading it changes nothing.
  const [configHosts, setConfigHosts] = useState(0);
  useEffect(() => {
    if (!firstRun) return;
    ipc
      .sshConfigHosts()
      .then((scan) => setConfigHosts(scan.found ? scan.hosts.length : 0))
      .catch(() => setConfigHosts(0));
  }, [firstRun]);

  const q = query.trim().toLowerCase();
  const matches = useMemo(
    () =>
      q
        ? connections.filter((c) =>
            [c.name, c.host, c.username, c.folder, ...c.tags].some((f) => f.toLowerCase().includes(q))
          )
        : connections,
    [connections, q]
  );
  const groups = useMemo(() => {
    const list = groupByFolder(matches);
    // The host being typed into the form, in the folder it is going to.
    if (editor === "" && draft) {
      const at = list.findIndex(([folder]) => folder === draft.folder);
      if (at < 0) {
        list.push([draft.folder, []]);
        list.sort(([a], [b]) => a.localeCompare(b));
      }
    }
    return list;
  }, [matches, editor, draft]);
  // A lone unnamed group needs no heading; it is simply "the hosts".
  const showGroupTitles = groups.length > 1 || (groups[0] !== undefined && groups[0][0] !== "");

  const target = typedAddress(query);
  const savedTarget = target ? findSavedHost(target, connections) : undefined;
  const connectTyped = () => {
    if (!target) return;
    setConnectError("");
    quickConnect(target).catch((e) => setConnectError(String(e)));
  };

  const card = (c: Connection) => {
    const open = openHosts[c.id];
    return (
      <div key={c.id} className={`host-card${editor === c.id ? " editing" : ""}`}>
        <button
          className="host-card-main"
          // Same rule as the panel's row: one click connects, and a
          // double-click's second click is not a second session.
          onClick={(e) => {
            if (e.detail <= 1) goToConnection(c);
          }}
          onContextMenu={(e) => hostMenu.open(e, c)}
          title={[
            c.name,
            hostLine(c, connections),
            c.forwards.length ? `Forwards: ${c.forwards.map(forwardLabel).join(", ")}` : "",
            c.tags.join(", "),
          ]
            .filter(Boolean)
            .join("\n")}
        >
          <span
            className={`host-avatar${c.tags.length ? "" : " untagged"}`}
            style={
              c.tags.length
                ? ({ "--host-color": tagColor(c.tags[0], tagColors) } as React.CSSProperties)
                : undefined
            }
          >
            {hostInitial(c.name)}
          </span>
          <span className="host-text">
            <span className="item-name">{c.name}</span>
            <span className="host-address">{hostLine(c, connections)}</span>
          </span>
          {open && <span className={`status-dot ${open.status}`} />}
        </button>
        {/* The other ways into a host, beside the click that opens its
            terminal: its files in a tab of their own, and its form. */}
        <span className="host-card-actions">
          <button
            className="icon-btn"
            aria-label={`Browse files on ${c.name}`}
            title="Browse files (SFTP)"
            onClick={() => openHostFiles(c)}
          >
            <FolderIcon size={15} />
          </button>
          <button className="icon-btn" aria-label={`Edit ${c.name}`} title="Edit" onClick={() => editHost(c.id)}>
            <PencilIcon size={14} />
          </button>
        </span>
      </div>
    );
  };

  const draftCard = draft && (
    <div key="draft" className="host-card editing draft" aria-hidden>
      <div className="host-card-main">
        <span className="host-avatar untagged">
          {draft.name || draft.host ? hostInitial(draft.name || draft.host) : <PlusIcon />}
        </span>
        <span className="host-text">
          <span className="item-name">{draft.name || draft.host || "New host"}</span>
          <span className="host-address">
            {draft.host ? hostAddress({ username: draft.username, host: draft.host, port: 22 }) : "Type its address"}
          </span>
        </span>
      </div>
    </div>
  );

  return (
    <>
          <h2>{firstRun ? "Add your first server" : "Hosts"}</h2>

          <div className="hosts-home-bar">
            <div className="hosts-search">
              <SearchIcon size={15} />
              <input
                {...noAutoAssist}
                value={query}
                placeholder={firstRun ? "Type user@host to connect right away" : "Find a host, or type user@host to connect"}
                aria-label="Find a host"
                onChange={(e) => {
                  setQuery(e.target.value);
                  setConnectError("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    // An address goes where it says; otherwise the first match.
                    if (target) connectTyped();
                    else if (matches[0]) goToConnection(matches[0]);
                  } else if (e.key === "Escape" && query) {
                    // Clears the field first; the next Escape closes the form.
                    e.preventDefault();
                    setQuery("");
                  }
                }}
              />
              {target && (
                <button className="btn small primary" onClick={connectTyped}>
                  {savedTarget ? `Go to ${savedTarget.name}` : "Connect"}
                </button>
              )}
            </div>
            {!firstRun && (
              <>
                <button className="btn" onClick={() => editHost("")}>
                  <PlusIcon size={14} />
                  New host
                </button>
                <button className="btn" onClick={() => setImporting(true)}>
                  Import
                </button>
              </>
            )}
          </div>
          {connectError && <div className="hosts-home-error">{connectError}</div>}

          {firstRun ? (
            <div className="home-choices">
              {configHosts > 0 && (
                <button className="home-choice primary" onClick={() => setImporting(true)}>
                  <strong>Import from ~/.ssh/config</strong>
                  <span>
                    {configHosts} host{configHosts === 1 ? "" : "s"} found. You pick which.
                  </span>
                </button>
              )}
              <button
                className={`home-choice${configHosts > 0 ? "" : " primary"}`}
                onClick={() => editHost("")}
              >
                <strong>＋ New host</strong>
                <span>An address and a username are enough.</span>
              </button>
            </div>
          ) : (
            <>
              {groups.map(([folder, list]) => (
                <section key={folder || "_root"} className="hosts-group">
                  {showGroupTitles && (
                    <h3>
                      {folder || "No folder"}
                      <span>{list.length}</span>
                    </h3>
                  )}
                  <div className="hosts-grid">
                    {editor === "" && draft && draft.folder === folder && draftCard}
                    {list.map(card)}
                  </div>
                </section>
              ))}
              {q && matches.length === 0 && (
                <p className="hosts-home-none">
                  No host matches “{query.trim()}”.
                  {target ? " Enter connects to it and saves it as a new host." : ""}
                </p>
              )}
            </>
          )}
      {importing && <SshConfigImportDialog onClose={() => setImporting(false)} />}
      {hostMenu.overlays}
    </>
  );
}
