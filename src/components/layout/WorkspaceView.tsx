import { useEffect, useRef, useState } from "react";
import { Action, Actions, DockLocation, Layout, Model, TabNode, TabSetNode } from "flexlayout-react";
import type {
  DragRectRenderCallback,
  DropInfo,
  IJsonModel,
  IJsonTabNode,
  Node as LayoutNode,
  NodeMouseEvent,
} from "flexlayout-react";
import { getDraggedConnection, isConnectionDrag } from "../../lib/dragConnection";
import { getDraggedPreset, isPresetDrag } from "../../lib/dragPreset";
import { ipc } from "../../lib/ipc";
import { openConnectionTerminal, openHostFiles } from "../../lib/openConnection";
import { SPLIT_KEYS } from "../../lib/splitKeys";
import {
  PANE_GLOBAL_ATTRS,
  readSavedPanes,
  singlePaneLayout,
  type SavedPanes,
} from "../../lib/paneTabs";
import { useFileTabsStore } from "../../stores/fileTabs";
import { FilesView } from "../files/FilesView";
import { terminalFromPreset } from "../../lib/openPreset";
import { getTerminalHandle } from "../../lib/terminalHandles";
import { registerWorkspace, type SplitDirection } from "../../lib/workspaceHandles";
import { spaceName } from "../../lib/spaces";
import type { Connection, TerminalDef, TerminalStatus, Workspace } from "../../lib/types";
import { useConnectionsStore } from "../../stores/connections";
import { useSettingsStore } from "../../stores/settings";
import { tagColor } from "../../lib/tags";
import { agentTooltip, aggregateStatus, effectiveStatus, hasClaude } from "../../lib/agentStatus";
import { useAgentsStore } from "../../stores/agents";
import { useTerminalsStore } from "../../stores/terminals";
import { useBroadcastStore } from "../../stores/broadcast";
import { ClaudeMark } from "../common/ClaudeMark";
import { ClaudeSessionsDialog } from "../dialogs/ClaudeSessionsDialog";
import { useWorkspacesStore } from "../../stores/workspaces";
import { useShellStore } from "../../stores/shell";
import {
  CrossIcon,
  FolderIcon,
  MaximizeIcon,
  RestoreIcon,
  SplitDownIcon,
  SplitRightIcon,
} from "../common/icons";
import { TerminalPane } from "./TerminalPane";
import { TabTitle } from "./TabTitle";
import { PaneTabStrip, type StripTab } from "./PaneTabStrip";
import { ContextMenu, MenuItem } from "../common/ContextMenu";
import { QUICK_SEARCH_HINT } from "../common/QuickSearch";
import { TerminalDialog } from "../dialogs/TerminalDialog";

/** Hosts listed under the strip's ＋ before it points at the palette. */
const NEW_TAB_MENU_HOSTS = 12;

/** A tab of the workspace: one FlexLayout model, its panes. */
interface PaneTab {
  id: string;
  model: Model;
}

/** Where a split asked the next terminal to go: beside or under a pane. */
interface Placement {
  tabId: string;
  paneId: string;
  dock: DockLocation;
}

/**
 * A pane holds one terminal, so a pane dragged onto another may land beside
 * it or under it, never inside it: that would stack two terminals in one
 * pane, with a tab strip of their own, which is the model this replaced.
 */
const allowPaneDrop = (_drag: LayoutNode, drop: DropInfo) =>
  drop.location !== DockLocation.CENTER ||
  (drop.node instanceof TabSetNode && drop.node.getChildren().length === 0);

function paneModel(json: IJsonModel): Model {
  let m: Model;
  try {
    m = Model.fromJson(json);
  } catch {
    m = Model.fromJson(singlePaneLayout());
  }
  // Also applies to layouts saved before these globals changed.
  m.doAction(Actions.updateModelAttributes(PANE_GLOBAL_ATTRS));
  m.setOnAllowDrop(allowPaneDrop);
  return m;
}

function panesOf(model: Model): TabNode[] {
  const out: TabNode[] = [];
  model.visitNodes((n) => {
    if (n instanceof TabNode) out.push(n);
  });
  return out;
}

/** The pane with the focus, or the first one before anything was clicked. */
function focusedPane(model: Model) {
  return model.getActiveTabset() ?? model.getFirstTabSet();
}

function focusedNode(model: Model) {
  return focusedPane(model)?.getSelectedNode() as TabNode | undefined;
}

interface Props {
  workspace: Workspace;
  visible: boolean;
}

export function WorkspaceView({ workspace, visible }: Props) {
  const terminals = useTerminalsStore((s) => s.byWorkspace[workspace.id]);
  const broadcastMembers = useBroadcastStore((s) => s.members);
  const statuses = useTerminalsStore((s) => s.statuses);
  const loadTerminals = useTerminalsStore((s) => s.load);
  const removeTerminal = useTerminalsStore((s) => s.remove);
  const saveTerminal = useTerminalsStore((s) => s.save);
  const reconnect = useTerminalsStore((s) => s.reconnect);
  const connections = useConnectionsStore((s) => s.connections);
  const tagColors = useSettingsStore((s) => s.tagColors);
  const saveLayout = useWorkspacesStore((s) => s.saveLayout);
  const allFileTabs = useFileTabsStore((s) => s.tabs);
  const fileTabs = allFileTabs.filter((t) => t.workspaceId === workspace.id);
  const closeFileTab = useFileTabsStore((s) => s.close);

  const setCwd = useTerminalsStore((s) => s.setCwd);
  const clearError = useTerminalsStore((s) => s.clearError);
  const activity = useTerminalsStore((s) => s.activity);
  const liveCwds = useTerminalsStore((s) => s.liveCwds);
  const startCwds = useTerminalsStore((s) => s.cwds);
  const clearActivity = useTerminalsStore((s) => s.clearActivity);
  const agents = useAgentsStore((s) => s.byTerminal);
  const heuristics = useAgentsStore((s) => s.byTerminalHeuristic);
  const finished = useAgentsStore((s) => s.finished);
  const claudeInstalled = useAgentsStore((s) => s.installed);
  const clearAttention = useAgentsStore((s) => s.clearAttention);
  const clearFinished = useAgentsStore((s) => s.clearFinished);
  const [resuming, setResuming] = useState<TerminalDef | null>(null);

  const [editing, setEditing] = useState<TerminalDef | null>(null);
  const [dropTarget, setDropTarget] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);

  // Read once, and only once: WorkspaceView is keyed by the workspace, and
  // from here on the models are the truth and the column only their copy.
  // (Reading an old layout again would mint new tab ids, and the active one
  // would match none of them.)
  const [saved] = useState(() => readSavedPanes(workspace.layout));
  const [tabs, setTabs] = useState<PaneTab[]>(() =>
    saved.tabs.map((t) => ({ id: t.id, model: paneModel(t.layout) }))
  );
  const [activeTab, setActiveTab] = useState<string | null>(saved.active);
  // Focus, names and maximize live inside the models, which React does not
  // watch: every model change bumps this, so the strip follows them.
  const [, setRevision] = useState(0);
  // The handles below are called from outside React's render (hotkeys, the
  // palette), and the sync effect changes the list more than once per run:
  // both need the list as it is now, not as of the last render.
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;
  const activeRef = useRef(activeTab);
  activeRef.current = activeTab;
  /**
   * Set by a split: where a terminal goes instead of a tab of its own, keyed
   * by the id it is being created with (`files:<connection id>` for a Files
   * pane, whose id the store makes). Keyed, not one slot: with one slot, two
   * splits in a row, or any terminal arriving while a split's save was still
   * pending, took each other's place, and one split became a tab.
   */
  const placementsRef = useRef(new Map<string, Placement>());

  const persist = () =>
    saveLayout(workspace.id, {
      kind: "pane-tabs",
      active: activeRef.current,
      tabs: tabsRef.current.map((t) => ({ id: t.id, layout: t.model.toJson() })),
    } satisfies SavedPanes);

  useEffect(() => {
    persist();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabs, activeTab]);

  useEffect(() => {
    loadTerminals(workspace.id);
  }, [workspace.id, loadTerminals]);

  const tabName = (t: TerminalDef) =>
    t.title || connections.find((c) => c.id === t.connectionId)?.name || "Terminal";
  const filesTabName = (connectionId: string) =>
    `${connections.find((c) => c.id === connectionId)?.name ?? "Host"} · files`;

  const locate = (nodeId: string) => {
    for (const tab of tabsRef.current) {
      const node = tab.model.getNodeById(nodeId);
      if (node instanceof TabNode) return { tab, node };
    }
    return undefined;
  };

  /** Looking at a pane is what its error, bell and "new output" dots were
   *  waiting for, so showing it clears them, as selecting a tab always has.
   *  It also keeps a chatty non-zero exit (a fruitless grep, a failing test
   *  loop) from souring the indicator permanently. */
  const markSeen = (terminalId: string) => {
    clearError(terminalId);
    clearAttention(terminalId);
    clearFinished(terminalId);
    clearActivity(terminalId);
  };

  /** Bring a tab forward: all its panes come into view at once. */
  const showTab = (id: string) => {
    const tab = tabsRef.current.find((t) => t.id === id);
    if (!tab) return;
    // Any tab chosen, the one already in front included, is the way back
    // from the hosts page to the sessions.
    if (isHostsArea) showHostsPage(null);
    activeRef.current = id;
    setActiveTab(id);
    panesOf(tab.model).forEach((n) => markSeen(n.getId()));
    const node = focusedNode(tab.model);
    // A frame later: the tab is display:none until React has drawn it.
    if (node) requestAnimationFrame(() => getTerminalHandle(node.getId())?.focus());
  };

  // Keep the tabs in step with the terminal defs and Files tabs: prune what
  // neither owns, place what is missing. A Files tab left in a saved layout
  // from the last run is pruned here: those last a session (stores/fileTabs).
  useEffect(() => {
    if (!terminals) return;
    const owned = new Set([...terminals.map((t) => t.id), ...fileTabs.map((f) => f.id)]);
    const before = tabsRef.current;
    let list = before;
    let active = activeRef.current;

    for (const tab of list) {
      for (const n of panesOf(tab.model)) {
        if (!owned.has(n.getId())) tab.model.doAction(Actions.deleteTab(n.getId()));
      }
    }
    // A tab whose last pane closed goes with it, and the one after it comes
    // forward, as in a browser.
    const kept = list.filter((t) => panesOf(t.model).length > 0);
    if (kept.length !== list.length) {
      if (active && !kept.some((t) => t.id === active)) {
        const at = list.findIndex((t) => t.id === active);
        const next =
          list.slice(at + 1).find((t) => kept.includes(t)) ??
          list
            .slice(0, Math.max(at, 0))
            .reverse()
            .find((t) => kept.includes(t));
        active = next?.id ?? null;
      }
      list = kept;
    }

    const missing: { json: IJsonTabNode; key: string; filesOf?: string }[] = [];
    const placed = (id: string) => list.some((t) => t.model.getNodeById(id));
    for (const t of terminals) {
      if (!placed(t.id))
        missing.push({ json: { type: "tab", id: t.id, name: tabName(t), component: "terminal" }, key: t.id });
    }
    for (const f of fileTabs) {
      if (!placed(f.id))
        missing.push({
          json: { type: "tab", id: f.id, name: filesTabName(f.connectionId), component: "files" },
          key: `files:${f.connectionId}`,
          filesOf: f.connectionId,
        });
    }

    for (const { json, key, filesOf } of missing) {
      const placement = placementsRef.current.get(key);
      placementsRef.current.delete(key);
      let into: PaneTab | undefined;
      let paneId: string | undefined;
      let dock = DockLocation.RIGHT;
      // A split: beside or under the pane it was asked from.
      if (placement) {
        const tab = list.find((t) => t.id === placement.tabId);
        if (tab?.model.getNodeById(placement.paneId) instanceof TabSetNode) {
          into = tab;
          paneId = placement.paneId;
          dock = placement.dock;
        }
      }
      // A host's files open beside a session on that host, the one in the
      // tab in front first, so the two read as one place.
      if (!paneId && filesOf) {
        const order = [...list].sort((a, b) => Number(b.id === active) - Number(a.id === active));
        for (const tab of order) {
          const session = panesOf(tab.model).find(
            (n) => terminals.find((x) => x.id === n.getId())?.connectionId === filesOf
          );
          const pane = session?.getParent();
          if (pane instanceof TabSetNode) {
            into = tab;
            paneId = pane.getId();
            break;
          }
        }
      }
      if (into && paneId) {
        into.model.doAction(Actions.addNode(json, paneId, dock, -1, true));
        const pane = into.model.getNodeById(json.id ?? "")?.getParent();
        if (pane instanceof TabSetNode) into.model.doAction(Actions.setActiveTabset(pane.getId()));
        active = into.id;
      } else {
        // Anything else is a tab of its own, at the end of the strip.
        const tab = { id: crypto.randomUUID(), model: paneModel(singlePaneLayout(json)) };
        list = [...list, tab];
        active = tab.id;
      }
    }

    if (!active || !list.some((t) => t.id === active)) active = list[0]?.id ?? null;
    if (list === before && active === activeRef.current) return;
    tabsRef.current = list;
    activeRef.current = active;
    setTabs(list);
    setActiveTab(active);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terminals, fileTabs.length, fileTabs.map((f) => f.id).join()]);

  // Resolve ${VARS} in titles and apply them to the pane heads.
  useEffect(() => {
    if (!terminals) return;
    const apply = (id: string, name: string) => {
      const found = locate(id);
      if (found && found.node.getName() !== name) found.tab.model.doAction(Actions.renameTab(id, name));
    };
    for (const t of terminals) {
      const raw = tabName(t);
      if (raw.includes("${")) {
        ipc.variablesResolve(workspace.id, t.id).then((vars) => {
          apply(t.id, raw.replace(/\$\{([^}]+)\}/g, (m, k) => vars[k] ?? m));
        });
      } else {
        apply(t.id, raw);
      }
    }
    for (const f of fileTabs) apply(f.id, filesTabName(f.connectionId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terminals, allFileTabs, connections, tabs]);

  if (import.meta.env.DEV) (window as any).__paneTabs = tabsRef;

  const factory = (node: TabNode) => {
    if (node.getComponent() === "files") {
      const f = fileTabs.find((t) => t.id === node.getId());
      const c = f && connections.find((x) => x.id === f.connectionId);
      if (!c) return <div className="empty-state">This host is no longer saved.</div>;
      return <FilesView connection={c} />;
    }
    const terminal = terminals?.find((t) => t.id === node.getId());
    if (!terminal) return <div className="empty-state">Terminal not found</div>;
    return <TerminalPane terminal={terminal} />;
  };

  /**
   * A connection dropped on the layout becomes a terminal in this workspace.
   * The tab id is generated here so the node FlexLayout inserts at the drop
   * location already matches the terminal def that is saved right after
   * (terminals_save honours a supplied id).
   */
  const createTerminalForConnection = (c: Connection, id: string) =>
    saveTerminal({
      id,
      workspaceId: workspace.id,
      connectionId: c.id,
      title: c.name,
      startupTasks: [],
      sortOrder: 0,
      shell: "",
    });

  /**
   * A plain local terminal, straight away, with no dialog: in a tab of its
   * own, or where a split's placement says. It starts in the directory
   * `fromTerminalId` is currently in; when that can't be read (or there is no
   * terminal to inherit from) the shell opens in the space's folder or ~.
   */
  const openLocalTerminal = async (fromTerminalId?: string, id: string = crypto.randomUUID()) => {
    if (fromTerminalId) {
      // Where the shell says it is first: PowerShell's cd never reaches the
      // process, so asking the process would open the new pane where the old
      // one started.
      const cwd =
        useTerminalsStore.getState().liveCwds[fromTerminalId] ??
        (await ipc.ptyCwd(fromTerminalId).catch(() => null));
      if (cwd) setCwd(id, cwd);
    }
    await saveTerminal({
      id,
      workspaceId: workspace.id,
      connectionId: null,
      title: "Terminal",
      startupTasks: [],
      sortOrder: 0,
      shell: "",
    });
  };

  /**
   * Spaces are local and the hosts area is ssh: a space's tabs are its
   * project's shells, and every session on a server lives in hosts mode. So
   * the ＋ in a space opens a local terminal straight away, and in the hosts
   * area it offers only the hosts. An ssh tab already in a space (from before
   * the two were split) keeps working; nothing here adds another.
   */
  const isHostsArea = workspace.kind === "hosts";

  /** The host a pane's terminal or Files view is on, if it has one. */
  const hostOf = (nodeId: string | undefined) => {
    if (!nodeId) return undefined;
    const connectionId =
      terminals?.find((t) => t.id === nodeId)?.connectionId ??
      fileTabs.find((f) => f.id === nodeId)?.connectionId;
    return connectionId ? connections.find((c) => c.id === connectionId) : undefined;
  };

  /**
   * A new pane to the right of a pane or under it, in the same tab, holding a
   * terminal like the one there: a space's shell opens in the same directory,
   * the hosts area's session on the same host (a Files pane counts as its
   * host). With nothing to copy in the hosts area, nothing happens: a split is
   * "one more of these", and picking a host is what the ＋ menu is for.
   */
  const splitPane = (direction: SplitDirection, tabId?: string, paneId?: string) => {
    const tab = tabsRef.current.find((t) => t.id === (tabId ?? activeRef.current));
    if (!tab) return;
    const pane = (paneId ? tab.model.getNodeById(paneId) : undefined) ?? focusedPane(tab.model);
    if (!(pane instanceof TabSetNode)) return;
    const selectedId = pane.getSelectedNode()?.getId();
    const dock = direction === "right" ? DockLocation.RIGHT : DockLocation.BOTTOM;
    const placement = { tabId: tab.id, paneId: pane.getId(), dock };
    const id = crypto.randomUUID();
    const unplace = () => placementsRef.current.delete(id);
    if (isHostsArea) {
      const host = hostOf(selectedId);
      if (!host) return;
      placementsRef.current.set(id, placement);
      createTerminalForConnection(host, id).catch(unplace);
      return;
    }
    placementsRef.current.set(id, placement);
    openLocalTerminal(selectedId, id).catch(unplace);
  };

  /** A new tab: the ＋ at the end of the strip, Ctrl+T's equivalent. */
  const newTab = (fromTerminalId?: string) => openLocalTerminal(fromTerminalId);

  /**
   * A pane's "Files" button: the host's files in a pane beside this one, or
   * the Files pane already open for it brought forward.
   */
  const openFilesBeside = (host: Connection, tabId: string, paneId: string) => {
    const open = useFileTabsStore
      .getState()
      .tabs.find((f) => f.connectionId === host.id && f.workspaceId === workspace.id);
    if (open) {
      focusTerminal(open.id);
      return;
    }
    const key = `files:${host.id}`;
    placementsRef.current.set(key, { tabId, paneId, dock: DockLocation.RIGHT });
    openHostFiles(host).catch(() => placementsRef.current.delete(key));
  };

  // The hosts page, laid over these sessions below their tab strip.
  const hostsHomeOpen = useShellStore((s) => isHostsArea && s.hostsPage !== null);
  const showHostsPage = useShellStore((s) => s.showHostsPage);

  /**
   * What the hosts area's ＋ offers: the hosts, so a new session on a server
   * is one click from where the tab will appear rather than a trip to the
   * sidebar. The list is capped so the menu stays on screen; the palette has
   * the rest.
   */
  const newTabMenu = (): MenuItem[] => {
    const hosts = [...useConnectionsStore.getState().connections].sort((a, b) =>
      a.name.localeCompare(b.name)
    );
    const items: MenuItem[] = [];
    if (!hosts.length) {
      items.push({ label: "No hosts yet: add one in the sidebar", muted: true });
    }
    for (const c of hosts.slice(0, NEW_TAB_MENU_HOSTS)) {
      items.push({
        label: c.name,
        // Always a new session: the ＋ is a request for another tab, unlike a
        // click on the host itself, which goes to the one already open.
        onClick: () => {
          createTerminalForConnection(c, crypto.randomUUID());
        },
      });
    }
    if (hosts.length > NEW_TAB_MENU_HOSTS) {
      items.push({ label: `All hosts: ${QUICK_SEARCH_HINT}`, muted: true });
    }
    return items;
  };

  /**
   * Both sidebar drags produce a terminal; only the source of its settings
   * differs. A preset is copied in full (connection, shell, startup tasks and
   * variables), a connection contributes just itself.
   */
  const draggedItem = (dataTransfer: DataTransfer | null) => {
    // Hosts and presets are dragged from hosts mode, and land in the hosts
    // area only; a space takes local terminals (see `isHostsArea`).
    if (!isHostsArea) return undefined;
    if (isConnectionDrag(dataTransfer)) {
      const c = getDraggedConnection();
      if (c) return { name: c.name, create: (id: string) => createTerminalForConnection(c, id) };
    }
    if (isPresetDrag(dataTransfer)) {
      const p = getDraggedPreset();
      if (p) return { name: p.name, create: (id: string) => terminalFromPreset(p, workspace.id, id) };
    }
    return undefined;
  };

  /** Dropped beside a pane, the drag becomes a pane there; FlexLayout has
   *  already placed the node by the time the terminal is saved. */
  const onExternalDrag = (model: Model) => (event: React.DragEvent<HTMLElement>) => {
    const item = draggedItem(event.dataTransfer);
    if (!item) return undefined;
    const id = crypto.randomUUID();
    return {
      json: { type: "tab", id, name: item.name, component: "terminal" },
      onDrop: (node?: unknown) => {
        // node is undefined when the drag was cancelled, so nothing was added.
        if (!node) return;
        item.create(id).catch(() => {
          model.doAction(Actions.deleteTab(id));
        });
      },
    };
  };

  // The layout is not mounted while the workspace is empty, so the empty state
  // takes the drop itself; the sync effect then gives it a tab. So does the
  // strip: a host dropped there is a new tab, not a pane.
  const dropAsNewTab = (event: React.DragEvent<HTMLElement>) => {
    event.preventDefault();
    setDropTarget(false);
    draggedItem(event.dataTransfer)?.create(crypto.randomUUID());
  };

  const closeNode = (nodeId: string) => {
    const files = fileTabs.find((x) => x.id === nodeId);
    if (files) {
      closeFileTab(files.id);
      return true;
    }
    const t = terminals?.find((x) => x.id === nodeId);
    if (!t) return false;
    // The store owns removal, not Actions.deleteTab: a direct model action
    // bypasses the Layout's onAction, so the terminal def would survive and
    // the sync effect would put the pane straight back.
    removeTerminal(t);
    return true;
  };

  const closeTab = (id: string) => {
    const tab = tabsRef.current.find((t) => t.id === id);
    if (!tab) return;
    panesOf(tab.model).forEach((n) => closeNode(n.getId()));
  };

  const moveTab = (id: string, before: string | null) => {
    const list = tabsRef.current;
    const moving = list.find((t) => t.id === id);
    if (!moving) return;
    const rest = list.filter((t) => t.id !== id);
    const at = before ? rest.findIndex((t) => t.id === before) : rest.length;
    const next = [...rest.slice(0, at < 0 ? rest.length : at), moving, ...rest.slice(at < 0 ? rest.length : at)];
    tabsRef.current = next;
    setTabs(next);
  };

  /** Right-clicking a pane's head exposes the per-terminal actions. */
  const paneContextMenu =
    (tab: PaneTab): NodeMouseEvent =>
    (node, event) => {
      if (node.getType() !== "tab") return;
      const paneId = node.getParent()?.getId();
      const files = fileTabs.find((x) => x.id === node.getId());
      if (files) {
        const c = connections.find((x) => x.id === files.connectionId);
        event.preventDefault();
        setMenu({
          x: event.clientX,
          y: event.clientY,
          items: [
            ...(c ? [{ label: `Open a terminal on ${c.name}`, onClick: () => openConnectionTerminal(c) }] : []),
            { separator: true, label: "" },
            { label: "Close files", danger: true, onClick: () => closeFileTab(files.id) },
          ],
        });
        return;
      }
      const t = terminals?.find((x) => x.id === node.getId());
      if (!t) return;
      // "Close others" acts on this tab's panes, not the whole workspace, so
      // the terminals in other tabs are left alone.
      const siblings = panesOf(tab.model)
        .map((n) => terminals?.find((x) => x.id === n.getId()))
        .filter((x): x is TerminalDef => !!x && x.id !== t.id);
      const sshHost = t.connectionId ? connections.find((c) => c.id === t.connectionId) : undefined;
      event.preventDefault();
      setMenu({
        x: event.clientX,
        y: event.clientY,
        items: [
          { label: "Split right", onClick: () => splitPane("right", tab.id, paneId) },
          { label: "Split down", onClick: () => splitPane("down", tab.id, paneId) },
          { separator: true, label: "" },
          { label: "Reconnect", onClick: () => reconnect(t.id) },
          { label: "Terminal settings…", onClick: () => setEditing(t) },
          ...(sshHost && paneId
            ? [{ label: "Browse files (SFTP)", onClick: () => openFilesBeside(sshHost, tab.id, paneId) }]
            : []),
          { separator: true, label: "" },
          {
            label: broadcastMembers.includes(t.id) ? "Remove from broadcast" : "Add to broadcast",
            onClick: () => useBroadcastStore.getState().toggle(t.id),
          },
          ...((terminals ?? []).length > 1
            ? [
                {
                  label: `Broadcast to all ${(terminals ?? []).length} terminals here`,
                  onClick: () => useBroadcastStore.getState().set((terminals ?? []).map((x) => x.id)),
                },
              ]
            : []),
          ...(broadcastMembers.length
            ? [{ label: "Stop broadcasting", onClick: () => useBroadcastStore.getState().stop() }]
            : []),
          // Hidden entirely without Claude Code: an action that can only ever
          // say "nothing here" is worse than no action at all.
          ...(claudeInstalled ? [{ label: "Resume Claude session…", onClick: () => setResuming(t) }] : []),
          { separator: true, label: "" },
          ...(siblings.length > 0
            ? [
                {
                  label: `Close other panes (${siblings.length})`,
                  danger: true,
                  onClick: () => siblings.forEach((x) => removeTerminal(x)),
                },
              ]
            : []),
          { label: "Close terminal", danger: true, onClick: () => removeTerminal(t) },
        ],
      });
    };

  const tabContextMenu = (id: string, e: React.MouseEvent) => {
    const tab = tabsRef.current.find((t) => t.id === id);
    if (!tab) return;
    const panes = panesOf(tab.model).length;
    const others = tabsRef.current.filter((t) => t.id !== id);
    setMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        ...(isHostsArea
          ? []
          : [{ label: "New tab", onClick: () => newTab(focusedNode(tab.model)?.getId()) }]),
        { label: "Split right", onClick: () => splitPane("right", tab.id) },
        { label: "Split down", onClick: () => splitPane("down", tab.id) },
        { separator: true, label: "" },
        ...(others.length
          ? [{ label: `Close other tabs (${others.length})`, danger: true, onClick: () => others.forEach((t) => closeTab(t.id)) }]
          : []),
        {
          label: panes > 1 ? `Close tab and its ${panes} panes` : "Close tab",
          danger: true,
          onClick: () => closeTab(id),
        },
      ],
    });
  };

  /**
   * Dragging a pane shows the same faded, dashed ghost as dragging a
   * connection out of the sidebar; the styling lives on
   * .flexlayout__drag_rect, so only the contents are supplied here.
   */
  const renderDragRect: DragRectRenderCallback = (content, node) => {
    if (!node || node.getType() !== "tab") return content;
    return (
      <>
        <span className="dot" />
        {(node as TabNode).getName()}
      </>
    );
  };

  const focusTerminal = (terminalId: string) => {
    const found = locate(terminalId);
    if (!found) return;
    const { tab, node } = found;
    tab.model.doAction(Actions.selectTab(terminalId));
    const pane = node.getParent();
    if (pane instanceof TabSetNode) tab.model.doAction(Actions.setActiveTabset(pane.getId()));
    showTab(tab.id);
  };

  /**
   * Publish this workspace's grid to the quick search palette and hotkeys.
   * Re-registered on every render so the handle always closes over the
   * current callbacks.
   */
  useEffect(() =>
    registerWorkspace(workspace.id, {
      focusTerminal,
      openTerminal: () => {
        const tab = tabsRef.current.find((t) => t.id === activeRef.current);
        newTab(tab ? focusedNode(tab.model)?.getId() : undefined);
      },
      splitActive: (direction) => splitPane(direction),
      activeTerminal: () => {
        const tab = tabsRef.current.find((t) => t.id === activeRef.current);
        return (tab && focusedNode(tab.model)?.getId()) ?? null;
      },
      closeActiveTerminal: () => {
        const tab = tabsRef.current.find((t) => t.id === activeRef.current);
        const node = tab && focusedNode(tab.model);
        return node ? closeNode(node.getId()) : false;
      },
      cycleTab: (step) => {
        const list = tabsRef.current;
        if (list.length < 2) return;
        const at = list.findIndex((t) => t.id === activeRef.current);
        showTab(list[(at + step + list.length) % list.length].id);
      },
    })
  );

  const onAction = (action: Action) => {
    if (action.type === Actions.DELETE_TAB) {
      closeNode(action.data.node);
    }
    if (action.type === Actions.SELECT_TAB) {
      if (isHostsArea) showHostsPage(null);
      markSeen(action.data.tabNode);
    }
    return action;
  };

  const signals = { agents, heuristics, finished, activity };
  const statusOf = (id: string) => effectiveStatus(id, statuses[id]?.status ?? "idle", signals);
  const hintOf = (id: string) =>
    agentTooltip(agents[id], heuristics[id], finished[id]) ??
    statuses[id]?.message ??
    (activity[id] ? "New output since you last looked" : undefined);

  const stripTabs: StripTab[] = tabs.map((tab) => {
    const panes = panesOf(tab.model);
    const focused = focusedNode(tab.model) ?? panes[0];
    const termIds = panes.map((n) => n.getId()).filter((id) => terminals?.some((t) => t.id === id));
    const statusList: TerminalStatus[] = termIds.map(statusOf);
    const host = hostOf(focused?.getId());
    const tag = host?.tags[0];
    return {
      id: tab.id,
      label: focused?.getName() ?? "Terminal",
      status: aggregateStatus(statusList),
      hint: focused && termIds.includes(focused.getId()) ? hintOf(focused.getId()) : undefined,
      panes: panes.length,
      tag: tag ? { name: tag, color: tagColor(tag, tagColors) } : undefined,
      claude: termIds.some((id) => hasClaude(id, agents, heuristics)),
    };
  });

  const renderLayout = (tab: PaneTab) => (
    <Layout
      model={tab.model}
      factory={factory}
      // Resize the panes (and their terminals) live while dragging a
      // splitter, instead of only moving the splitter line.
      realtimeResize
      onExternalDrag={onExternalDrag(tab.model)}
      onAction={onAction}
      onModelChange={() => {
        setRevision((r) => r + 1);
        persist();
      }}
      onContextMenu={paneContextMenu(tab)}
      onRenderDragRect={renderDragRect}
      icons={{
        maximize: <MaximizeIcon size={14} />,
        restore: <RestoreIcon size={14} />,
        closeTabset: <CrossIcon size={14} />,
      }}
      onRenderTab={(node, renderValues) => {
        const id = node.getId();
        const files = fileTabs.find((x) => x.id === id);
        if (files) {
          const tag = connections.find((c) => c.id === files.connectionId)?.tags[0];
          renderValues.leading = (
            <span className="tab-leading">
              <span className="tab-files-icon" title="Files">
                <FolderIcon size={13} />
              </span>
              {tag && <span className="tab-tag" style={{ background: tagColor(tag, tagColors) }} title={tag} />}
            </span>
          );
          renderValues.content = <TabTitle name={node.getName()} />;
          return;
        }
        const hint = hintOf(id);
        // A host's pane carries its host's first tag as a stripe, so a
        // production session looks different from a staging one at a glance.
        const def = terminals?.find((t) => t.id === id);
        const host = def?.connectionId ? connections.find((c) => c.id === def.connectionId) : undefined;
        const tag = host?.tags[0];
        renderValues.leading = (
          <span className="tab-leading">
            <span className={`status-dot ${statusOf(id)}`} title={hint} />
            {tag && <span className="tab-tag" style={{ background: tagColor(tag, tagColors) }} title={tag} />}
          </span>
        );
        // The head says what the pane is and where, as Herdr's do: a local
        // shell's directory, a session's user@host.
        const where = host
          ? `${host.username ? `${host.username}@` : ""}${host.host}`
          : liveCwds[id] ?? startCwds[id];
        renderValues.content = (
          <>
            <TabTitle name={node.getName()} />
            {where && (
              <span className="tab-path" title={where}>
                {where}
              </span>
            )}
          </>
        );
        if (broadcastMembers.includes(id)) {
          renderValues.buttons.push(
            <span key="broadcast" className="broadcast-badge" title="Typing in any broadcast pane also types here">
              ⇉
            </span>
          );
        }
        if (hasClaude(id, agents, heuristics)) {
          renderValues.buttons.push(<ClaudeMark key="claude" title={hint ?? "Claude is open"} />);
        }
      }}
      onRenderTabSet={(node, renderValues) => {
        if (!(node instanceof TabSetNode)) return;
        const selectedId = node.getSelectedNode()?.getId();
        const host = hostOf(selectedId);
        const isFiles = fileTabs.some((f) => f.id === selectedId);
        // A session's files, one click from the session: Termius keeps SFTP
        // that close to every host, and so does this.
        if (host && !isFiles) {
          renderValues.buttons.push(
            <button
              key="files"
              className="tabset-btn pane-files"
              title={`${host.name}'s files (SFTP)`}
              onClick={() => openFilesBeside(host, tab.id, node.getId())}
            >
              <FolderIcon size={14} />
              Files
            </button>
          );
        }
        // In the hosts area only where there is a host to open again (see
        // splitPane). Maximize and close follow, drawn by FlexLayout.
        if (!isHostsArea || host) {
          renderValues.buttons.push(
            <button
              key="split-right"
              className="tabset-btn pane-split"
              title={`Split right (${SPLIT_KEYS.right})`}
              aria-label="Split right"
              onClick={() => splitPane("right", tab.id, node.getId())}
            >
              <SplitRightIcon size={15} />
            </button>,
            <button
              key="split-down"
              className="tabset-btn pane-split"
              title={`Split down (${SPLIT_KEYS.down})`}
              aria-label="Split down"
              onClick={() => splitPane("down", tab.id, node.getId())}
            >
              <SplitDownIcon size={15} />
            </button>
          );
        }
      }}
    />
  );

  const empty = !terminals || terminals.length + fileTabs.length === 0;

  return (
    <div
      className={`workspace-view${hostsHomeOpen ? " hosts-home-open" : ""}`}
      style={{ display: visible ? "flex" : "none" }}
    >
      {empty && (
        <div
          className={`empty-state${dropTarget ? " drop-target" : ""}`}
          onDragOver={(e) => {
            if (!isHostsArea) return;
            if (!isConnectionDrag(e.dataTransfer) && !isPresetDrag(e.dataTransfer)) return;
            e.preventDefault();
            // "move" matches the effectAllowed set in the sidebar; "copy"
            // would put a + badge on the cursor.
            e.dataTransfer.dropEffect = "move";
            setDropTarget(true);
          }}
          onDragLeave={() => setDropTarget(false)}
          onDrop={dropAsNewTab}
        >
          <h2>{spaceName(workspace)}</h2>
          {isHostsArea ? (
            <>
              <span>No sessions yet. Pick a host, or drag one here.</span>
              <button
                className="btn primary"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  setMenu({ x: r.left, y: r.bottom + 4, items: newTabMenu() });
                }}
              >
                + Open a host
              </button>
            </>
          ) : (
            <>
              <span>
                {workspace.folder
                  ? `No terminals yet. A new one starts in ${workspace.folder}.`
                  : "No terminals yet."}
              </span>
              <button className="btn primary" onClick={() => newTab()}>
                + New terminal
              </button>
            </>
          )}
        </div>
      )}
      {!empty && (
        <>
          <PaneTabStrip
            tabs={stripTabs}
            active={hostsHomeOpen ? null : activeTab}
            hosts={
              isHostsArea
                ? {
                    on: hostsHomeOpen,
                    onClick: () => showHostsPage(useShellStore.getState().lastHostsPage),
                  }
                : undefined
            }
            newTitle={isHostsArea ? "New session on a host" : "New terminal (in a tab of its own)"}
            onSelect={showTab}
            onClose={closeTab}
            onNew={(e) => {
              if (!isHostsArea) {
                const tab = tabsRef.current.find((t) => t.id === activeRef.current);
                newTab(tab ? focusedNode(tab.model)?.getId() : undefined);
                return;
              }
              const r = e.currentTarget.getBoundingClientRect();
              setMenu({ x: r.left, y: r.bottom + 4, items: newTabMenu() });
            }}
            onContextMenu={tabContextMenu}
            onMove={moveTab}
            acceptsDrop={(e) =>
              isHostsArea && (isConnectionDrag(e.dataTransfer) || isPresetDrag(e.dataTransfer))
            }
            onDropItem={dropAsNewTab}
          />
          <div className="pane-tabs-body">
            {tabs.map((tab) => (
              // Every tab stays mounted, hidden, so switching tabs never
              // restarts a session: unmounting a terminal closes its PTY.
              <div
                key={tab.id}
                className="pane-tab-body"
                style={{ display: tab.id === activeTab ? "block" : "none" }}
              >
                {renderLayout(tab)}
              </div>
            ))}
          </div>
        </>
      )}
      {menu && <ContextMenu {...menu} onClose={() => setMenu(null)} />}
      {resuming && <ClaudeSessionsDialog terminalId={resuming.id} onClose={() => setResuming(null)} />}
      {editing && (
        <TerminalDialog
          workspaceId={workspace.id}
          terminal={editing}
          onClose={() => setEditing(null)}
          onSaved={(t) => {
            const found = locate(t.id);
            if (found) found.tab.model.doAction(Actions.renameTab(t.id, tabName(t)));
          }}
        />
      )}
    </div>
  );
}
