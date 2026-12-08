import { useFileTabsStore } from "../../stores/fileTabs";
import { useShellStore, type HostsPage } from "../../stores/shell";
import { useTerminalsStore } from "../../stores/terminals";
import { useWorkspacesStore } from "../../stores/workspaces";

/**
 * The hosts page in front, if one is: in hosts mode, the one asked for, or
 * the last one whenever there is no session to show (no hosts area yet, or
 * every tab closed). Null while a session is in front. The panel's list of
 * pages shows only then, as Termius's vault sidebar does: a session gets the
 * whole width.
 */
export function useHostsPageInFront(): { page: HostsPage; overTabs: boolean } | null {
  const mode = useWorkspacesStore((s) => s.mode);
  const activeId = useWorkspacesStore((s) => s.activeId);
  const asked = useShellStore((s) => s.hostsPage);
  const last = useShellStore((s) => s.lastHostsPage);
  const tabs =
    useTerminalsStore((s) => (activeId ? s.byWorkspace[activeId]?.length ?? 0 : 0)) +
    useFileTabsStore((s) => s.tabs.filter((t) => t.workspaceId === activeId).length);
  if (mode !== "hosts") return null;
  const sessions = Boolean(activeId) && tabs > 0;
  if (sessions && !asked) return null;
  return { page: asked ?? last, overTabs: sessions };
}
