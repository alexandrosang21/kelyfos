import { create } from "zustand";
import { useWorkspacesStore } from "./workspaces";

/** The pages of Settings, in the order its list shows them. "claude" is the
 *  Agents page; the id predates the name and callers still use it. */
export type SettingsSection =
  | "terminal"
  | "appearance"
  | "claude"
  | "variables"
  | "sync"
  | "mods"
  | "advanced";

/**
 * The pages of hosts mode, listed in its panel the way Termius lists its
 * vault: the hosts themselves, then what belongs to all of them.
 */
export type HostsPage = "hosts" | "forwarding" | "known" | "presets";

/**
 * What the rail has in front, beyond the mode the workspaces store owns.
 *
 * Spaces and Hosts are modes: they decide which workspace is on screen, and
 * `useWorkspacesStore.mode` already follows them. Snippets and Settings are
 * not. Snippets is only a different list in the panel, pasted into whatever
 * terminal was last used, so it leaves the mode alone. Settings is a page laid
 * over the work area, with the terminals still running underneath it.
 */
interface ShellState {
  /** The open Settings page, or null when Settings is closed. */
  settings: SettingsSection | null;
  /** The panel shows snippets instead of the mode's own list. */
  snippets: boolean;
  /**
   * The hosts page in front of the sessions, or null when a session is. An
   * empty hosts area shows `lastHostsPage` whatever this says; this is for
   * bringing a page back while sessions are open, as Termius's Vaults tab
   * does.
   */
  hostsPage: HostsPage | null;
  /** The page the "Hosts" tab and the rail bring back. */
  lastHostsPage: HostsPage;
  /** The host the Known hosts page opens on, from a host's "Host key…". */
  knownHostsFocus: { host: string; port: number } | null;
  /**
   * The host being edited beside that page: a saved host's id, "" for a new
   * one, or null when nothing is. The form docks there rather than over it,
   * so every host stays in view while one is being filled in.
   */
  hostEditor: string | null;
  /** What the new-host form holds so far, drawn as a card in the grid. */
  hostDraft: { name: string; host: string; username: string; folder: string } | null;
  openSettings: (section?: SettingsSection) => void;
  closeSettings: () => void;
  showSnippets: (on: boolean) => void;
  /** Bring a hosts page in front, or the sessions back with null. */
  showHostsPage: (page: HostsPage | null) => void;
  /** The Known hosts page, opened on one host's keys. */
  openKnownHosts: (focus: { host: string; port: number }) => void;
  /** Open the host form beside the hosts page: an id, or "" for a new host. */
  editHost: (id: string) => void;
  closeHostEditor: () => void;
  setHostDraft: (draft: ShellState["hostDraft"]) => void;
}

export const useShellStore = create<ShellState>((set) => ({
  settings: null,
  snippets: false,
  hostsPage: null,
  lastHostsPage: "hosts",
  knownHostsFocus: null,
  hostEditor: null,
  hostDraft: null,
  openSettings: (section = "terminal") => set({ settings: section }),
  closeSettings: () => set({ settings: null }),
  showSnippets: (on) => set({ snippets: on, settings: null }),
  showHostsPage: (page) =>
    set(
      page
        ? { hostsPage: page, lastHostsPage: page, knownHostsFocus: null, settings: null, snippets: false }
        : // The sessions come forward: the form beside the page goes with it.
          { hostsPage: null, hostEditor: null, hostDraft: null }
    ),
  openKnownHosts: (focus) => {
    const ws = useWorkspacesStore.getState();
    if (ws.mode !== "hosts") ws.setMode("hosts");
    set({ hostsPage: "known", lastHostsPage: "known", knownHostsFocus: focus, settings: null, snippets: false });
  },
  editHost: (id) => {
    // Every way in (the panel's ＋, a card, a menu) docks the form beside
    // whichever hosts page is up, or the hosts themselves, in hosts mode.
    const ws = useWorkspacesStore.getState();
    if (ws.mode !== "hosts") ws.setMode("hosts");
    set((s) => {
      const page = s.hostsPage ?? "hosts";
      return { hostsPage: page, lastHostsPage: page, hostEditor: id, hostDraft: null, settings: null, snippets: false };
    });
  },
  closeHostEditor: () => set({ hostEditor: null, hostDraft: null }),
  setHostDraft: (hostDraft) => set({ hostDraft }),
}));

/** Which list the panel shows, and which rail item is lit. */
export type ShellPanel = "spaces" | "hosts" | "snippets" | "settings";

export function useShellPanel(): ShellPanel {
  const mode = useWorkspacesStore((s) => s.mode);
  const settings = useShellStore((s) => s.settings);
  const snippets = useShellStore((s) => s.snippets);
  return settings ? "settings" : snippets ? "snippets" : mode;
}

// Reaching a terminal from anywhere (the palette, an agent row, a snippet run
// on its hosts) has to bring it into view, so a change of workspace closes the
// Settings page over it. A change of mode also leaves the snippets list: the
// rail then lights the side that just came forward.
useWorkspacesStore.subscribe((state, prev) => {
  const patch: Partial<ShellState> = {};
  if (state.activeId !== prev.activeId || state.mode !== prev.mode) patch.settings = null;
  if (state.mode !== prev.mode) patch.snippets = false;
  if (Object.keys(patch).length) useShellStore.setState(patch);
});
