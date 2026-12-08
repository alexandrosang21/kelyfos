import { useEffect } from "react";

import { useConnectionsStore } from "../../stores/connections";
import { useShellStore, type HostsPage } from "../../stores/shell";
import { ConnectionDialog } from "../dialogs/ConnectionDialog";
import { ForwardsPage } from "./ForwardsPage";
import { HostsHome } from "./HostsHome";
import { KnownHostsPage } from "./KnownHostsPage";
import { PresetsPage } from "./PresetsPage";

interface Props {
  page: HostsPage;
  /**
   * Laid over sessions that are open, below their tab strip, so the tabs stay
   * in reach and choosing one is the way back. Without it the page fills the
   * area: nothing is open behind it.
   */
  overTabs: boolean;
}

/**
 * Hosts mode's pages, as Termius's vault: picked from the panel's list,
 * shown in the work area, with the host form docked on the right of
 * whichever is up. They are what an empty hosts area shows, and they come
 * back over open sessions from the "Hosts" item at the head of their tab
 * strip (shell store `hostsPage`).
 *
 * Not tabs: a tab would be saved in the layout, could be closed, split or
 * dragged away, and none of that means anything for a page that lists what
 * the tabs are opened from.
 */
export function HostsPages({ page, overTabs }: Props) {
  const connections = useConnectionsStore((s) => s.connections);
  const editor = useShellStore((s) => s.hostEditor);
  const closeHostEditor = useShellStore((s) => s.closeHostEditor);

  // A host that was being edited and has since been deleted (from a menu, or
  // by sync) takes its form with it.
  const editing = editor ? connections.find((c) => c.id === editor) : undefined;
  useEffect(() => {
    if (editor && !editing) closeHostEditor();
  }, [editor, editing, closeHostEditor]);

  return (
    <div className={`hosts-home${overTabs ? " over-tabs" : ""}`}>
      <div className="hosts-home-main">
        {/* Keyed by the page, so changing it replays the entrance. */}
        <div className="hosts-home-inner" key={page}>
          {page === "hosts" ? (
            <HostsHome />
          ) : page === "forwarding" ? (
            <ForwardsPage />
          ) : page === "known" ? (
            <KnownHostsPage />
          ) : (
            <PresetsPage />
          )}
        </div>
      </div>
      {editor !== null && (editor === "" || editing) && (
        <ConnectionDialog key={editor || "new"} docked connection={editing ?? null} onClose={closeHostEditor} />
      )}
    </div>
  );
}
