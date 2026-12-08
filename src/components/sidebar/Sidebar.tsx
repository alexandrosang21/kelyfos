import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { save as saveFileDialog } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";

import { CONNECTION_DRAG_TYPE, setDraggedConnection } from "../../lib/dragConnection";
import { ipc } from "../../lib/ipc";
import { goToConnection, openConnectionTerminal, openHostFiles } from "../../lib/openConnection";
import { openPresetTerminal } from "../../lib/openPreset";
import { forwardLabel, groupByFolder, hostInitial, hostLine } from "../../lib/hosts";
import { tagColor } from "../../lib/tags";
import { noAutoAssist } from "../../lib/inputProps";
import type { Connection, Snippet, Team, Workspace } from "../../lib/types";
import { hostsLabel, runOnTargets, sendSnippet, targetHosts } from "../../lib/snippets";
import { aggregateStatus } from "../../lib/agentStatus";
import { newSpaceHere, pickFolderAsSpace } from "../../lib/newSpace";
import {
  agentRows,
  isSpace,
  spaceName,
  pinnedFirst,
  shortAgo,
  spaceColor,
  togglePin,
  type AgentGroup,
  type AgentRow,
} from "../../lib/spaces";
import { useBranches } from "../../lib/useBranches";
import { getWorkspace, whenWorkspaceReady } from "../../lib/workspaceHandles";
import { useSnippetsStore } from "../../stores/snippets";
import { useAgentMessagesStore } from "../../stores/agentMessages";
import { AgentMessageDialog } from "../dialogs/AgentMessageDialog";
import { TeamDialog } from "../dialogs/TeamDialog";
import { TeamPanel } from "../dialogs/TeamPanel";
import { useTeamsStore } from "../../stores/teams";
import { useAgentsStore } from "../../stores/agents";
import { useConnectionsStore } from "../../stores/connections";
import { usePresetsStore } from "../../stores/presets";
import { useSettingsStore } from "../../stores/settings";
import { useTerminalsStore, workspaceStatus } from "../../stores/terminals";
import { useWorkspacesStore } from "../../stores/workspaces";
import { ConfirmDialog, type ConfirmRequest } from "../common/ConfirmDialog";
import { ContextMenu, MenuItem } from "../common/ContextMenu";
import { QUICK_SEARCH_HINT } from "../common/QuickSearch";
import { ScrollArea } from "../common/ScrollArea";
import { ConnectionDialog } from "../dialogs/ConnectionDialog";
import { PresetsDialog } from "../dialogs/PresetsDialog";
import { SnippetDialog } from "../dialogs/SnippetDialog";
import { SshConfigImportDialog } from "../dialogs/SshConfigImportDialog";
import { KnownHostsDialog } from "../dialogs/KnownHostsDialog";
import { HostImportDialog } from "../dialogs/HostImportDialog";
import { WorkspaceDialog } from "../dialogs/WorkspaceDialog";
import { SettingsNav } from "../settings/SettingsView";
import { useShellPanel, useShellStore, type ShellPanel } from "../../stores/shell";

/** Rail glyphs: 24-unit grid, 2px stroke, drawn at 19px. One family, so the
 *  rail reads as a set and not as three borrowed icons. */
function RailSpacesIcon() {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function RailHostsIcon() {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3" y="4" width="18" height="6.5" rx="1.5" />
      <rect x="3" y="13.5" width="18" height="6.5" rx="1.5" />
      <path d="M7 7.25h.01M7 16.75h.01" strokeLinecap="round" strokeWidth="2.6" />
    </svg>
  );
}

function RailSnippetsIcon() {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="m7.5 10 3 2-3 2M13 15h4" />
    </svg>
  );
}

/** The panel's outline with its divider: shows or hides the list beside the rail. */
function PanelIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <path d="M9.5 4.5v15" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function SearchIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      className="sidebar-search-icon"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

/** Three dots: more for a section, in a menu. */
function MoreIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden>
      <circle cx="5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="19" cy="12" r="1.8" />
    </svg>
  );
}

/** A folder: open a project folder as a space. */
function FolderIcon() {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
    </svg>
  );
}

/** A pin: this row stays at the top of its list. */
function PinIcon() {
  return (
    <svg className="pin-mark" viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-label="Pinned">
      <path d="M12 17v5M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6Z" />
    </svg>
  );
}

/** Three heads: agents working together. */
function TeamsIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="8" r="3" />
      <circle cx="5" cy="10" r="2.2" />
      <circle cx="19" cy="10" r="2.2" />
      <path d="M7 19a5 5 0 0 1 10 0M1.5 18a3.6 3.6 0 0 1 5-3.2M22.5 18a3.6 3.6 0 0 0-5-3.2" />
    </svg>
  );
}

/** A speech bubble: write to an agent. */
function MessageIcon() {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12Z" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 15a1.6 1.6 0 0 0 .32 1.77l.06.06a1.9 1.9 0 1 1-2.7 2.7l-.05-.06a1.6 1.6 0 0 0-1.78-.32 1.6 1.6 0 0 0-.97 1.47V21a1.9 1.9 0 0 1-3.8 0v-.1a1.6 1.6 0 0 0-1.04-1.46 1.6 1.6 0 0 0-1.77.32l-.06.06a1.9 1.9 0 1 1-2.7-2.7l.06-.06a1.6 1.6 0 0 0 .32-1.77 1.6 1.6 0 0 0-1.47-.98H3a1.9 1.9 0 0 1 0-3.8h.1a1.6 1.6 0 0 0 1.46-1.03 1.6 1.6 0 0 0-.32-1.78l-.06-.05a1.9 1.9 0 1 1 2.7-2.7l.06.06a1.6 1.6 0 0 0 1.77.32H9a1.6 1.6 0 0 0 .97-1.47V3a1.9 1.9 0 1 1 3.8 0v.1a1.6 1.6 0 0 0 .97 1.47 1.6 1.6 0 0 0 1.78-.32l.05-.06a1.9 1.9 0 1 1 2.7 2.7l-.06.06a1.6 1.6 0 0 0-.32 1.77V9a1.6 1.6 0 0 0 1.47.97H21a1.9 1.9 0 0 1 0 3.8h-.1a1.6 1.6 0 0 0-1.47.97Z" />
    </svg>
  );
}

/** Waiting first: it is the one group that stays stuck until somebody acts. */
const AGENT_GROUPS: { group: AgentGroup | "pinned"; label: string }[] = [
  { group: "waiting", label: "Waiting for you" },
  { group: "working", label: "Working" },
  { group: "idle", label: "Idle" },
];

/** One shared empty list for the pin selectors; see NO_ENTRIES in TeamPanel. */
const NO_PINS: string[] = [];

/** Statuses worth a dot on the other mode's switch: something over there is
 *  waiting to be looked at. */
const NOTICE: string[] = ["ai_waiting", "ai_done", "error"];

/**
 * Alphabetical throughout the sidebar: the lists come back in insertion order,
 * which is the one order the user cannot predict from the row itself. Every
 * caller sorts a filter() copy, so the stores' own arrays are never touched.
 */
const byName = <T extends { name: string }>(a: T, b: T) =>
  a.name.localeCompare(b.name);

/** How a host's dot reads in its tooltip, by the status it shows. */
const HOST_STATE: Record<string, string> = {
  connected: "Connected",
  connecting: "Connecting",
  error: "Could not connect, or dropped,",
  disconnected: "Ended",
};

interface Menu {
  x: number;
  y: number;
  items: MenuItem[];
}

interface Props {
  onOpenQuickSearch: () => void;
}

/** The panel's heading for each thing the rail can put in front. */
const PANEL_TITLES: Record<ShellPanel, string> = {
  spaces: "Spaces",
  hosts: "Hosts",
  snippets: "Snippets",
  settings: "Settings",
};

/** Bring a terminal forward wherever it is: its workspace, then its tab. */
function goToTerminal(row: Pick<AgentRow, "workspaceId" | "terminalId">) {
  useWorkspacesStore.getState().open(row.workspaceId);
  const handle = getWorkspace(row.workspaceId);
  if (handle) handle.focusTerminal(row.terminalId);
  else whenWorkspaceReady(row.workspaceId, (h) => h.focusTerminal(row.terminalId));
}

export function Sidebar({ onOpenQuickSearch }: Props) {
  const workspaces = useWorkspacesStore((s) => s.workspaces);
  const mode = useWorkspacesStore((s) => s.mode);
  const setMode = useWorkspacesStore((s) => s.setMode);
  const panel = useShellPanel();
  const openSettings = useShellStore((s) => s.openSettings);
  const closeSettings = useShellStore((s) => s.closeSettings);
  const showSnippets = useShellStore((s) => s.showSnippets);
  const titles = useAgentsStore((s) => s.titles);
  const agentSince = useAgentsStore((s) => s.since);
  // Re-render twice a minute so "working 3m" keeps counting.
  const [, setClock] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setClock((c) => c + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const claudeInstalled = useAgentsStore((s) => s.installed);
  const wsSearch = useWorkspacesStore((s) => s.search);
  const setWsSearch = useWorkspacesStore((s) => s.setSearch);
  const openWorkspace = useWorkspacesStore((s) => s.open);
  const activeId = useWorkspacesStore((s) => s.activeId);
  const openIds = useWorkspacesStore((s) => s.openIds);
  const removeWorkspace = useWorkspacesStore((s) => s.remove);
  const duplicateWorkspace = useWorkspacesStore((s) => s.duplicate);

  const connections = useConnectionsStore((s) => s.connections);
  const removeConnection = useConnectionsStore((s) => s.remove);
  const duplicateConnection = useConnectionsStore((s) => s.duplicate);

  const presets = usePresetsStore((s) => s.presets);

  const snippets = useSnippetsStore((s) => s.snippets);
  const removeSnippet = useSnippetsStore((s) => s.remove);
  const duplicateSnippet = useSnippetsStore((s) => s.duplicate);

  const byWorkspace = useTerminalsStore((s) => s.byWorkspace);
  const statuses = useTerminalsStore((s) => s.statuses);
  const agents = useAgentsStore((s) => s.byTerminal);
  const heuristics = useAgentsStore((s) => s.byTerminalHeuristic);
  const finished = useAgentsStore((s) => s.finished);
  const activity = useTerminalsStore((s) => s.activity);

  const collapsedFolders = useSettingsStore((s) => s.ui.collapsedFolders);
  const collapsed = useSettingsStore((s) => s.ui.sidebarCollapsed ?? false);
  const setUi = useSettingsStore((s) => s.setUi);
  const tagColors = useSettingsStore((s) => s.tagColors);

  // The element handed to setDragImage() has to stay in the document while the
  // drag runs (the browser rasterizes it on the next frame), so it is parked
  // off-screen and torn down on dragend.
  const dragImageRef = useRef<HTMLDivElement | null>(null);

  const makeDragImage = (name: string) => {
    dragImageRef.current?.remove();
    const el = document.createElement("div");
    el.className = "connection-drag-image";
    const dot = document.createElement("span");
    dot.className = "dot";
    el.append(dot, document.createTextNode(name));
    document.body.appendChild(el);
    dragImageRef.current = el;
    return el;
  };

  const [menu, setMenu] = useState<Menu | null>(null);
  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);
  const [editWorkspace, setEditWorkspace] = useState<Workspace | null>(null);
  const [editConnection, setEditConnection] = useState<Connection | null>(null);
  const [creatingConnection, setCreatingConnection] = useState(false);
  const [importingConfig, setImportingConfig] = useState(false);
  const [importing, setImporting] = useState<"putty" | "csv" | null>(null);
  const [knownHosts, setKnownHosts] = useState<{ host: string; port: number } | null | undefined>(undefined);
  const [managingPresets, setManagingPresets] = useState(false);
  const [editSnippet, setEditSnippet] = useState<Snippet | null>(null);
  // Recipients ticked when the message dialog opens; null when it is closed.
  const [messaging, setMessaging] = useState<string[] | null>(null);
  const queuedMessages = useAgentMessagesStore((s) => s.queued);
  const pinnedSpaces = useSettingsStore((s) => s.ui.pinnedSpaces ?? NO_PINS);
  const pinnedAgents = useSettingsStore((s) => s.ui.pinnedAgents ?? NO_PINS);
  const teams = useTeamsStore((s) => s.teams);
  const removeTeam = useTeamsStore((s) => s.remove);
  const [editTeam, setEditTeam] = useState<Team | null>(null);
  const [creatingTeam, setCreatingTeam] = useState(false);
  const [openTeamId, setOpenTeamId] = useState<string | null>(null);
  const [creatingSnippet, setCreatingSnippet] = useState(false);
  // Said under the section for a moment when there is no terminal to send to;
  // a snippet that silently does nothing reads as broken.
  const [snippetNotice, setSnippetNotice] = useState("");
  const noticeTimer = useRef<number | undefined>(undefined);

  const filteredWorkspaces = useMemo(() => {
    // The rail has no search field, so a query left behind before collapsing
    // would hide workspaces with nothing on screen explaining why.
    const q = collapsed ? "" : wsSearch.toLowerCase();
    return workspaces
      .filter(isSpace)
      .filter(
        (w) =>
          spaceName(w).toLowerCase().includes(q) ||
          w.folder.toLowerCase().includes(q) ||
          w.tags.some((t) => t.toLowerCase().includes(q))
      )
      .sort(byName);
  }, [workspaces, wsSearch, collapsed]);

  const branches = useBranches(filteredWorkspaces);

  // Claude, wherever it runs: the spaces' terminals and the hosts area's.
  const agentList = useMemo(
    () =>
      agentRows(workspaces, openIds, byWorkspace, statuses, { agents, heuristics, finished, activity }, titles, agentSince),
    [workspaces, openIds, byWorkspace, statuses, agents, heuristics, finished, activity, titles, agentSince]
  );

  const hostsAreaWs = workspaces.find((w) => w.kind === "hosts");

  const filteredConnections = useMemo(() => {
    const q = wsSearch.toLowerCase();
    return connections
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.host.toLowerCase().includes(q) ||
          c.username.toLowerCase().includes(q) ||
          c.tags.some((t) => t.toLowerCase().includes(q))
      )
      .sort(byName);
  }, [connections, wsSearch]);

  // Tabs per host that are on screen, and the state of the best of them. Only
  // open workspaces count: a terminal saved in a closed one has no session
  // behind it. Since the session is ssh itself, its status is the
  // connection's: connected, still connecting, or ended (an ssh failure is
  // "error"). One working tab is what matters, so a live one outranks a
  // failed one, and a failed one outranks a clean end.
  const openHosts = useMemo(() => {
    const rank: Record<string, number> = { connected: 4, busy: 4, connecting: 3, error: 2 };
    const hosts: Record<string, { count: number; status: string }> = {};
    for (const id of openIds) {
      for (const t of byWorkspace[id] ?? []) {
        if (!t.connectionId) continue;
        const raw = statuses[t.id]?.status ?? "connecting";
        const status = raw === "busy" ? "connected" : raw;
        const prev = hosts[t.connectionId];
        hosts[t.connectionId] = {
          count: (prev?.count ?? 0) + 1,
          status:
            prev && (rank[prev.status] ?? 1) >= (rank[status] ?? 1) ? prev.status : status,
        };
      }
    }
    return hosts;
  }, [openIds, byWorkspace, statuses]);

  const filteredSnippets = useMemo(() => {
    const q = wsSearch.toLowerCase();
    return snippets
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) || s.command.toLowerCase().includes(q)
      )
      .sort(byName);
  }, [snippets, wsSearch]);

  const runSnippet = async (s: Snippet, run: boolean) => {
    if (await sendSnippet(s, run)) return;
    setSnippetNotice("Click into a terminal first, then the snippet.");
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setSnippetNotice(""), 3500);
  };

  const connectionFolders = useMemo(
    () => groupByFolder(filteredConnections),
    [filteredConnections]
  );

  // While searching, every folder opens: a hidden match reads as "no results".
  const isCollapsed = (folder: string) =>
    !wsSearch && collapsedFolders.includes(folder);

  const toggleFolder = (folder: string) =>
    setUi({
      collapsedFolders: collapsedFolders.includes(folder)
        ? collapsedFolders.filter((f) => f !== folder)
        : [...collapsedFolders, folder],
    });

  const exportWorkspace = async (w: Workspace) => {
    const json = await ipc.workspaceExport(w.id);
    const path = await saveFileDialog({
      defaultPath: `${spaceName(w).toLowerCase().replace(/\s+/g, "-")}.workspace.json`,
      filters: [{ name: "Space", extensions: ["json"] }],
    });
    if (path) await writeTextFile(path, json);
  };

  const workspaceMenu = (e: React.MouseEvent, w: Workspace) => {
    e.preventDefault();
    setMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        { label: "Open", onClick: () => openWorkspace(w.id) },
        {
          label: pinnedSpaces.includes(w.id) ? "Unpin" : "Pin to top",
          onClick: () => setUi({ pinnedSpaces: togglePin(pinnedSpaces, w.id) }),
        },
        { label: "Edit…", onClick: () => setEditWorkspace(w) },
        { label: "Duplicate", onClick: () => duplicateWorkspace(w.id) },
        { label: "Export…", onClick: () => exportWorkspace(w) },
        { separator: true, label: "" },
        {
          label: "Delete",
          danger: true,
          onClick: () =>
            setConfirming({
              title: "Delete space",
              message: `Delete space "${spaceName(w)}"?`,
              detail: byWorkspace[w.id]?.length
                ? `Its ${byWorkspace[w.id].length} terminal(s) and its variables are deleted too.`
                : "Its variables are deleted too.",
              onConfirm: () => removeWorkspace(w.id),
            }),
        },
      ],
    });
  };

  const connectionMenu = (e: React.MouseEvent, c: Connection) => {
    e.preventDefault();
    setMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        { label: "Connect", onClick: () => goToConnection(c) },
        { label: "Open new session", onClick: () => openConnectionTerminal(c) },
        { label: "Browse files (SFTP)", onClick: () => openHostFiles(c) },
        // This host's presets, by name: what the Presets list was mostly for.
        ...presets
          .filter((p) => p.connectionId === c.id)
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((p) => ({ label: `Open “${p.name}”`, onClick: () => openPresetTerminal(p) })),
        { label: "Host key…", onClick: () => setKnownHosts({ host: c.host, port: c.port }) },
        { label: "Edit…", onClick: () => setEditConnection(c) },
        { label: "Duplicate", onClick: () => duplicateConnection(c.id) },
        { separator: true, label: "" },
        {
          label: "Delete",
          danger: true,
          onClick: () => {
            const affected = presets.filter((p) => p.connectionId === c.id);
            // The database clears their reference (ON DELETE SET NULL); said
            // here so the change in how they connect is not a surprise later.
            const through = connections.filter((x) => x.jumpHostId === c.id);
            const details = [
              affected.length
                ? `${affected.length} preset(s) built on it are deleted too: ${affected
                    .map((p) => p.name)
                    .join(", ")}.`
                : "",
              through.length
                ? `${through.map((x) => x.name).join(", ")} ${
                    through.length === 1 ? "connects" : "connect"
                  } through it, and will connect directly instead.`
                : "",
            ].filter(Boolean);
            setConfirming({
              title: "Delete host",
              message: `Delete host "${c.name}"?`,
              detail: details.length ? details.join(" ") : undefined,
              onConfirm: () => removeConnection(c.id),
            });
          },
        },
      ],
    });
  };

  // Running on hosts always asks first, naming them and the command: it
  // connects to servers and executes there, so it is a step further than even
  // "Paste and run", which at least lands in a terminal the user is looking at.
  const askRunOnTargets = (s: Snippet) => {
    const hosts = targetHosts(s, connections);
    if (!hosts.length) return;
    const lines = s.command.split("\n");
    setConfirming({
      title: "Run snippet",
      message: `Run "${s.name}" on ${hosts.map((c) => c.name).join(", ")}?`,
      detail: `Each host opens in a new tab and runs: ${lines[0]}${
        lines.length > 1 ? ` (and ${lines.length - 1} more line${lines.length > 2 ? "s" : ""})` : ""
      }`,
      confirmLabel: "Run",
      onConfirm: () => {
        runOnTargets(s).catch(() => {});
      },
    });
  };

  const snippetMenu = (e: React.MouseEvent, s: Snippet) => {
    e.preventDefault();
    const hosts = targetHosts(s, connections);
    setMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        { label: "Paste", onClick: () => runSnippet(s, false) },
        { label: "Paste and run", onClick: () => runSnippet(s, true) },
        ...(hosts.length
          ? [{ label: `Run on ${hostsLabel(hosts)}…`, onClick: () => askRunOnTargets(s) }]
          : []),
        { label: "Edit…", onClick: () => setEditSnippet(s) },
        { label: "Duplicate", onClick: () => duplicateSnippet(s.id) },
        { separator: true, label: "" },
        {
          label: "Delete",
          danger: true,
          onClick: () =>
            setConfirming({
              title: "Delete snippet",
              message: `Delete snippet "${s.name}"?`,
              onConfirm: () => removeSnippet(s.id),
            }),
        },
      ],
    });
  };

  const workspaceDot = (w: Workspace) =>
    workspaceStatus(byWorkspace[w.id], statuses, {
      agents,
      heuristics,
      finished,
      activity,
    });

  const toggleCollapsed = () => setUi({ sidebarCollapsed: !collapsed });

  // A dot on the switch for the side that is not in front, when something
  // there wants looking at: an agent waiting or finished, or an error. Without
  // it, Claude asking a question in a space goes unseen from hosts mode.
  const noticeOf = (ids: string[]) => {
    const status = aggregateStatus(
      ids.map((id) =>
        workspaceStatus(byWorkspace[id], statuses, { agents, heuristics, finished, activity })
      )
    );
    return NOTICE.includes(status) ? status : null;
  };
  const spacesNotice = noticeOf(openIds.filter((id) => id !== hostsAreaWs?.id));
  const hostsNotice =
    hostsAreaWs && openIds.includes(hostsAreaWs.id) ? noticeOf([hostsAreaWs.id]) : null;

  const agentQuery = wsSearch.toLowerCase();
  // Pinned spaces lead, then the rest alphabetically (filteredWorkspaces is
  // sorted by name already). The rail shows the same order.
  const spaceOrder = pinnedFirst(filteredWorkspaces, pinnedSpaces, (w) => w.id);
  const orderedSpaces = [...spaceOrder.pinned, ...spaceOrder.rest];

  const allFolders = groupByFolder(connections)
    .map(([folder]) => folder)
    .filter(Boolean);

  const hostsMenu = (e: React.MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    setMenu({
      x: r.left,
      y: r.bottom + 4,
      items: [
        { label: "Import from ~/.ssh/config…", onClick: () => setImportingConfig(true) },
        ...(navigator.platform.toLowerCase().includes("win")
          ? [{ label: "Import from PuTTY…", onClick: () => setImporting("putty") }]
          : []),
        { label: "Import from a CSV file (Termius…)…", onClick: () => setImporting("csv") },
        { label: "Known hosts…", onClick: () => setKnownHosts(null) },
        ...(allFolders.length
          ? [
              { label: "Collapse all folders", onClick: () => setUi({ collapsedFolders: allFolders }) },
              { label: "Expand all folders", onClick: () => setUi({ collapsedFolders: [] }) },
            ]
          : []),
        { separator: true, label: "" },
        { label: "Presets…", onClick: () => setManagingPresets(true) },
        { label: "Default SSH key and shell…", onClick: () => openSettings("terminal") },
        { label: "Backup and restore…", onClick: () => openSettings("advanced") },
      ],
    });
  };

  const agentMenu = (e: React.MouseEvent, r: AgentRow) => {
    e.preventDefault();
    setMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        { label: "Go to its tab", onClick: () => goToTerminal(r) },
        { label: "Message…", onClick: () => setMessaging([r.terminalId]) },
        {
          label: pinnedAgents.includes(r.terminalId) ? "Unpin" : "Pin to top",
          onClick: () => setUi({ pinnedAgents: togglePin(pinnedAgents, r.terminalId) }),
        },
      ],
    });
  };

  const teamMenu = (e: React.MouseEvent, t: Team) => {
    e.preventDefault();
    setMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        { label: "Open", onClick: () => setOpenTeamId(t.id) },
        { label: "Edit…", onClick: () => setEditTeam(t) },
        { separator: true, label: "" },
        {
          label: "Delete",
          danger: true,
          onClick: () =>
            setConfirming({
              title: "Delete team",
              message: `Delete team "${t.name}"?`,
              detail: "Its agents and their terminals are not touched.",
              onConfirm: () => {
                removeTeam(t.id).catch(() => {});
              },
            }),
        },
      ],
    });
  };

  const shownAgents = agentQuery
    ? agentList.filter(
        (r) =>
          r.title.toLowerCase().includes(agentQuery) || r.place.toLowerCase().includes(agentQuery)
      )
    : agentList;

  const openFolder = () => {
    pickFolderAsSpace().catch(() => {});
  };

  // Spaces mode: the projects, then whatever Claude is doing in them. The
  // agents section exists only where Claude does: a machine that has never
  // heard of it sees spaces and nothing else.
  const spacesContent = (
    <>
      {orderedSpaces.map((w) => {
        const count = byWorkspace[w.id]?.length ?? 0;
        return (
          <div
            key={w.id}
            className={`sidebar-item space-item${w.id === activeId ? " active" : ""}`}
            onClick={() => openWorkspace(w.id)}
            onContextMenu={(e) => workspaceMenu(e, w)}
            title={[
              w.name,
              w.folder,
              branches[w.id] ? `On ${branches[w.id]}` : "",
              w.tags.join(", "),
            ]
              .filter(Boolean)
              .join("\n")}
          >
            <span
              className="host-avatar bullet"
              style={{ "--host-color": spaceColor(w, tagColors) } as React.CSSProperties}
            >
              {spaceName(w).charAt(0).toUpperCase()}
            </span>
            {/* The branch under the name, not beside it: beside it, a long
                branch and a long name both lost their ends to one ellipsis. */}
            <span className="host-text">
              <span className="item-name">
                {spaceName(w)}
                {pinnedSpaces.includes(w.id) && <PinIcon />}
              </span>
              {branches[w.id] && <span className="host-address space-branch">{branches[w.id]}</span>}
            </span>
            {/* Only a space with terminals open has a state worth a dot. */}
            {count > 0 && <span className={`status-dot ${workspaceDot(w)}`} />}
          </div>
        );
      })}
      {filteredWorkspaces.length === 0 &&
        (wsSearch ? (
          <div className="sidebar-item sidebar-empty">No matching spaces</div>
        ) : (
          <button className="sidebar-cta" onClick={openFolder}>
            <PlusIcon />
            Open a project folder
          </button>
        ))}

      {(claudeInstalled || agentList.length > 0) && (
        <>
          <div className="sidebar-section-title">
            <span className="section-label">Agents</span>
            <span className="section-actions">
              {agentList.length > 0 && (
                <button title="Message agents…" onClick={() => setMessaging([])}>
                  <MessageIcon />
                </button>
              )}
              {/* A team starts here once there is none: an empty Teams heading
                  under every agent list was a section most people never use. */}
              {teams.length === 0 && agentList.length > 1 && (
                <button title="New team: agents that work on one task" onClick={() => setCreatingTeam(true)}>
                  <TeamsIcon />
                </button>
              )}
            </span>
          </div>
          {shownAgents.length === 0 && (
            <div className="sidebar-item sidebar-empty">
              {agentQuery ? "No matching agents" : "No Claude sessions running"}
            </div>
          )}
          {/* One line through every agent, each one a stop on it, grouped by
              what it needs from you. The line is drawn by .agent-line, so it
              runs unbroken from the first group to the last. */}
          {shownAgents.length > 0 && (
            <div className="agent-line">
              {[{ group: "pinned" as const, label: "Pinned" }, ...AGENT_GROUPS].map(({ group, label }) => {
                const agentOrder = pinnedFirst(shownAgents, pinnedAgents, (r) => r.terminalId);
                const list =
                  group === "pinned"
                    ? agentOrder.pinned
                    : agentOrder.rest.filter((r) => r.group === group);
                if (!list.length) return null;
                return (
                  <Fragment key={group}>
                    <div className="agent-group">
                      {label}
                      <span>{list.length}</span>
                    </div>
                    {list.map((r) => {
                      const queued = queuedMessages[r.terminalId]?.length ?? 0;
                      return (
                        <div
                          key={r.terminalId}
                          className={`sidebar-item agent-item station ${r.group}`}
                          onClick={() => goToTerminal(r)}
                          onContextMenu={(e) => agentMenu(e, r)}
                          title={[r.tooltip, `${r.title}\n${r.place}`].filter(Boolean).join("\n")}
                        >
                          <span className={`status-dot station-stop ${r.status}`} />
                          <span className="host-text">
                            <span className="item-name">{r.title}</span>
                            <span className="host-address">
                              {queued
                                ? `${r.place} · ${queued} message${queued > 1 ? "s" : ""} waiting`
                                : r.place}
                            </span>
                          </span>
                          <span className="station-time">{shortAgo(r.since)}</span>
                          <button
                            className="agent-msg"
                            title="Message this agent…"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMessaging([r.terminalId]);
                            }}
                          >
                            <MessageIcon />
                          </button>
                        </div>
                      );
                    })}
                  </Fragment>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Teams: agents across spaces working on one task. Listed once there is
          one; the first is made from the Agents heading. */}
      {teams.length > 0 && (
        <>
          <div className="sidebar-section-title">
            <span className="section-label">Teams</span>
            <button title="New team" onClick={() => setCreatingTeam(true)}>
              <PlusIcon />
            </button>
          </div>
          {teams.map((t) => {
            const statuses = t.members.flatMap((m) =>
              agentList.filter((a) => a.terminalId === m.terminalId).map((a) => a.status)
            );
            return (
              <div
                key={t.id}
                className="sidebar-item agent-item"
                onClick={() => setOpenTeamId(t.id)}
                onContextMenu={(e) => teamMenu(e, t)}
                title={t.members.map((m) => m.role || "Agent").join(", ")}
              >
                <span className={`status-dot ${statuses.length ? aggregateStatus(statuses) : "idle"}`} />
                <span className="host-text">
                  <span className="item-name">{t.name}</span>
                  <span className="host-address">
                    {t.members.length} agent{t.members.length === 1 ? "" : "s"}
                    {t.rules.length ? ` · ${t.rules.length} rule${t.rules.length === 1 ? "" : "s"}` : ""}
                  </span>
                </span>
              </div>
            );
          })}
        </>
      )}
    </>
  );

  // Hosts mode: the ssh side. Snippets have their own place on the rail now,
  // so this list is the hosts and nothing else.
  const hostsContent = (
    <>
      {connectionFolders.map(([folder, list]) => (
        <div key={folder || "_root"}>
          {folder && (
            <div
              className="sidebar-folder"
              onClick={() => toggleFolder(folder)}
              title={isCollapsed(folder) ? "Expand" : "Collapse"}
            >
              <span className={`folder-caret${isCollapsed(folder) ? "" : " open"}`} aria-hidden>
                <svg viewBox="0 0 10 10" width="10" height="10">
                  <path d="M3.5 2 6.5 5l-3 3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              {folder}
              <span className="folder-count">{list.length}</span>
            </div>
          )}
          {!isCollapsed(folder) && list.map((c) => {
            const open = openHosts[c.id];
            return (
              <div
                key={c.id}
                className="sidebar-item host-item"
                draggable
                onDragStart={(e) => {
                  setDraggedConnection(c);
                  // "move" (not "copy") so no platform + badge rides along;
                  // it also matches the dropEffect FlexLayout sets on hover.
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData(CONNECTION_DRAG_TYPE, c.id);
                  e.dataTransfer.setData("text/plain", c.name);
                  e.dataTransfer.setDragImage(makeDragImage(c.name), 16, 18);
                }}
                onDragEnd={() => {
                  setDraggedConnection(null);
                  dragImageRef.current?.remove();
                  dragImageRef.current = null;
                }}
                // One click connects. The second click of a double-click is
                // dropped: opening used to take a double-click, and the first
                // click's terminal is not saved yet when the second lands, so
                // the habit would otherwise open the host twice.
                onClick={(e) => {
                  if (e.detail <= 1) goToConnection(c);
                }}
                onContextMenu={(e) => connectionMenu(e, c)}
                title={[
                  c.name,
                  hostLine(c, connections),
                  c.forwards.length ? `Forwards: ${c.forwards.map(forwardLabel).join(", ")}` : "",
                  c.tags.length ? c.tags.join(", ") : "",
                  open
                    ? `${HOST_STATE[open.status] ?? "Open"} in ${open.count} tab${open.count > 1 ? "s" : ""}`
                    : "",
                ]
                  .filter(Boolean)
                  .join("\n")}
              >
                {/* Tags no longer get a line of chips here: the first one
                    colours the bullet, all of them are in the tooltip and the
                    search, and the row stays one host tall. */}
                <span
                  className={`host-avatar bullet${c.tags.length ? "" : " untagged"}`}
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
                {/* The other way into a host, beside the click that opens
                    its terminal: its files, in a tab of their own. */}
                <button
                  className="host-files-btn"
                  title="Browse files (SFTP)"
                  draggable={false}
                  onClick={(e) => {
                    e.stopPropagation();
                    openHostFiles(c);
                  }}
                >
                  <FolderIcon />
                </button>
              </div>
            );
          })}
        </div>
      ))}
      {filteredConnections.length === 0 &&
        (wsSearch ? (
          <div className="sidebar-item sidebar-empty">No matching hosts</div>
        ) : (
          <button className="sidebar-cta" onClick={() => setCreatingConnection(true)}>
            <PlusIcon />
            Add your first host
          </button>
        ))}
    </>
  );

  const snippetsContent = (
    <>
      {filteredSnippets.map((s) => (
        <div
          key={s.id}
          className="sidebar-item host-item snippet-item"
          // Pastes, never runs: a click in a list is too easy to make by
          // accident for the command to execute on it. Running is in the
          // context menu, one deliberate step further.
          onClick={(e) => {
            if (e.detail <= 1) runSnippet(s, false);
          }}
          onContextMenu={(e) => snippetMenu(e, s)}
          title={[s.name, s.command, s.description, "Click to paste into the terminal you were in; right-click to run it."]
            .filter(Boolean)
            .join("\n\n")}
        >
          <span className="host-avatar untagged snippet-glyph">{"›_"}</span>
          <span className="host-text">
            <span className="item-name">{s.name}</span>
            <span className="host-address snippet-line">{s.command.split("\n")[0]}</span>
          </span>
          {targetHosts(s, connections).length > 0 && (
            <button
              className="snippet-run"
              title={`Run on ${hostsLabel(targetHosts(s, connections))}…`}
              onClick={(e) => {
                e.stopPropagation();
                askRunOnTargets(s);
              }}
            >
              <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden>
                <path d="M7 4.5v15l12-7.5Z" />
              </svg>
            </button>
          )}
        </div>
      ))}
      {filteredSnippets.length === 0 &&
        (wsSearch ? (
          <div className="sidebar-item sidebar-empty">No matching snippets</div>
        ) : (
          <button className="sidebar-cta" onClick={() => setCreatingSnippet(true)}>
            <PlusIcon />
            Save a command as a snippet
          </button>
        ))}
      {snippetNotice && (
        <div className="sidebar-item sidebar-empty" role="status">{snippetNotice}</div>
      )}
    </>
  );

  // Menus and dialogs belong to every layout: the collapsed rail keeps the
  // workspace and host context menus, so it needs the editors behind them.
  const overlays = (
    <>
      {menu && <ContextMenu {...menu} onClose={() => setMenu(null)} />}
      {confirming && (
        <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />
      )}
      {editWorkspace && (
        <WorkspaceDialog workspace={editWorkspace} onClose={() => setEditWorkspace(null)} />
      )}
      {importingConfig && <SshConfigImportDialog onClose={() => setImportingConfig(false)} />}
      {importing && <HostImportDialog source={importing} onClose={() => setImporting(null)} />}
      {knownHosts !== undefined && (
        <KnownHostsDialog focus={knownHosts ?? undefined} onClose={() => setKnownHosts(undefined)} />
      )}
      {(creatingConnection || editConnection) && (
        <ConnectionDialog
          connection={editConnection}
          onClose={() => {
            setCreatingConnection(false);
            setEditConnection(null);
          }}
        />
      )}
      {(creatingTeam || editTeam) && (
        <TeamDialog
          team={editTeam}
          agents={agentList}
          onSaved={(t) => setOpenTeamId(t.id)}
          onClose={() => {
            setCreatingTeam(false);
            setEditTeam(null);
          }}
        />
      )}
      {openTeamId && !editTeam && teams.some((t) => t.id === openTeamId) && (
        <TeamPanel
          team={teams.find((t) => t.id === openTeamId)!}
          agents={agentList}
          onEdit={() => setEditTeam(teams.find((t) => t.id === openTeamId) ?? null)}
          onClose={() => setOpenTeamId(null)}
        />
      )}
      {messaging && (
        <AgentMessageDialog
          agents={agentList}
          initial={messaging}
          onClose={() => setMessaging(null)}
        />
      )}
      {(creatingSnippet || editSnippet) && (
        <SnippetDialog
          snippet={editSnippet}
          onClose={() => {
            setCreatingSnippet(false);
            setEditSnippet(null);
          }}
        />
      )}
      {managingPresets && <PresetsDialog onClose={() => setManagingPresets(false)} />}
    </>
  );

  // ---------- Rail ----------

  // Snippets and Settings have no collapsed form (a command or a settings page
  // cannot be told apart by an initial), so asking for either shows the panel
  // without changing the remembered choice to keep it folded.
  const panelShown = !collapsed || panel === "snippets" || panel === "settings";

  const pick = (target: ShellPanel) => {
    // The item already in front folds and unfolds the list, the way an
    // activity bar does: one target for "less of this".
    if (target === panel && (target === "spaces" || target === "hosts")) {
      toggleCollapsed();
      return;
    }
    if (target === panel) {
      if (target === "settings") closeSettings();
      else showSnippets(false);
      return;
    }
    if (target === "settings") {
      openSettings();
      return;
    }
    if (target === "snippets") {
      showSnippets(true);
      return;
    }
    closeSettings();
    showSnippets(false);
    setMode(target);
  };

  const railItems: { id: ShellPanel; label: string; icon: React.ReactNode; notice?: string | null }[] = [
    {
      id: "spaces",
      label: "Spaces: your projects and their agents",
      icon: <RailSpacesIcon />,
      // A dot for the side that is not in front, when something there wants
      // looking at. Without it, Claude asking a question in a space goes
      // unseen from hosts mode.
      notice: mode !== "spaces" ? spacesNotice : null,
    },
    {
      id: "hosts",
      label: "Hosts: SSH hosts and their files",
      icon: <RailHostsIcon />,
      notice: mode !== "hosts" ? hostsNotice : null,
    },
    { id: "snippets", label: "Snippets: saved commands", icon: <RailSnippetsIcon /> },
  ];

  // The white disc is one element that travels to whichever item is current,
  // so a change of place reads as movement rather than as two blinks.
  const railRef = useRef<HTMLElement>(null);
  const [disc, setDisc] = useState<number | null>(null);
  useLayoutEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const place = () => {
      const target = rail.querySelector<HTMLElement>(`[data-rail="${panel}"]`);
      setDisc(target ? target.offsetTop : null);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(rail);
    return () => observer.disconnect();
  }, [panel, collapsed]);

  const rail = (
    <nav className="rail" ref={railRef} aria-label="Sections">
      {disc !== null && (
        <span className="rail-disc" style={{ transform: `translateY(${disc}px)` }} aria-hidden />
      )}
      {railItems.map((item) => (
        <button
          key={item.id}
          data-rail={item.id}
          className={`rail-btn${panel === item.id ? " active" : ""}`}
          aria-current={panel === item.id ? "page" : undefined}
          title={item.label}
          onClick={() => pick(item.id)}
        >
          {item.icon}
          {item.notice && <span className={`rail-notice ${item.notice}`} />}
        </button>
      ))}

      {/* Folded, the rail keeps what the panel listed, as bullets: spaces or
          hosts by their initial, in their colour, the current one ringed. */}
      {collapsed && (panel === "spaces" || panel === "hosts") ? (
        <>
          <div className="rail-divider" />
          <ScrollArea className="rail-content">
            {panel === "hosts"
              ? filteredConnections.map((c) => (
                  <button
                    key={c.id}
                    className="rail-bullet"
                    title={`${c.name}\n${hostLine(c, connections)}`}
                    onClick={() => goToConnection(c)}
                    onContextMenu={(e) => connectionMenu(e, c)}
                  >
                    <span
                      className={`host-avatar bullet${c.tags.length ? "" : " untagged"}`}
                      style={
                        c.tags.length
                          ? ({ "--host-color": tagColor(c.tags[0], tagColors) } as React.CSSProperties)
                          : undefined
                      }
                    >
                      {hostInitial(c.name)}
                    </span>
                    {openHosts[c.id] && <span className={`status-dot ${openHosts[c.id].status}`} />}
                  </button>
                ))
              : orderedSpaces.map((w) => (
                  <button
                    key={w.id}
                    className={`rail-bullet${w.id === activeId ? " active" : ""}`}
                    title={[spaceName(w), branches[w.id] ? `On ${branches[w.id]}` : ""].filter(Boolean).join("\n")}
                    onClick={() => openWorkspace(w.id)}
                    onContextMenu={(e) => workspaceMenu(e, w)}
                  >
                    <span
                      className="host-avatar bullet"
                      style={{ "--host-color": spaceColor(w, tagColors) } as React.CSSProperties}
                    >
                      {spaceName(w).charAt(0).toUpperCase()}
                    </span>
                    {byWorkspace[w.id]?.length ? (
                      <span className={`status-dot ${workspaceDot(w)}`} />
                    ) : null}
                  </button>
                ))}
            {panel === "spaces" && (
              <button className="rail-btn rail-add" title="Open a folder as a space" onClick={openFolder}>
                <PlusIcon />
              </button>
            )}
          </ScrollArea>
        </>
      ) : (
        <div className="rail-gap" />
      )}

      {/* No field fits in the rail, so search is the way into the
          go-to-anything palette, which the same combo also opens. */}
      <button className="rail-btn" title={`Go to anything (${QUICK_SEARCH_HINT})`} onClick={onOpenQuickSearch}>
        <SearchIcon size={19} />
      </button>
      <button
        data-rail="settings"
        className={`rail-btn${panel === "settings" ? " active" : ""}`}
        aria-current={panel === "settings" ? "page" : undefined}
        title="Settings"
        onClick={() => pick("settings")}
      >
        <GearIcon />
      </button>
      <button
        className="rail-btn rail-toggle"
        title={collapsed ? "Show the list" : "Hide the list"}
        aria-pressed={!collapsed}
        onClick={toggleCollapsed}
      >
        <PanelIcon />
      </button>
    </nav>
  );

  // ---------- Panel ----------

  const panelActions =
    panel === "spaces" ? (
      <>
        <button className="icon-btn" title="Open a folder as a space" onClick={openFolder}>
          <FolderIcon />
        </button>
        <button
          className="icon-btn"
          title="New space: a terminal where you were, named after its folder"
          onClick={() => newSpaceHere().catch(() => {})}
        >
          <PlusIcon />
        </button>
      </>
    ) : panel === "hosts" ? (
      <>
        {/* One menu for everything about hosts that is not a host, so the
            heading keeps two buttons however many of these there get to be. */}
        <button className="icon-btn" title="More for hosts" onClick={hostsMenu}>
          <MoreIcon />
        </button>
        <button className="icon-btn" title="New host" onClick={() => setCreatingConnection(true)}>
          <PlusIcon />
        </button>
      </>
    ) : panel === "snippets" ? (
      <button className="icon-btn" title="New snippet" onClick={() => setCreatingSnippet(true)}>
        <PlusIcon />
      </button>
    ) : null;

  return (
    <div className={`sidebar${panelShown ? "" : " collapsed"}`}>
      {rail}
      <aside className="panel" aria-hidden={!panelShown} inert={!panelShown ? true : undefined}>
        <div className="panel-inner">
          <header className="panel-head">
            <h1>{PANEL_TITLES[panel]}</h1>
            <span className="panel-actions">{panelActions}</span>
          </header>

          {panel === "settings" ? (
            <SettingsNav />
          ) : (
            <>
              <div className="sidebar-search">
                <SearchIcon />
                <input
                  {...noAutoAssist}
                  placeholder={`Search ${PANEL_TITLES[panel].toLowerCase()}…`}
                  value={wsSearch}
                  onChange={(e) => setWsSearch(e.target.value)}
                />
                {/* The field filters the lists below; the badge is the way into
                    the go-to-anything palette, which the same combo also opens. */}
                <button className="sidebar-search-hint" title="Go to anything" onClick={onOpenQuickSearch}>
                  {QUICK_SEARCH_HINT}
                </button>
              </div>
              {/* Keyed by the list, so changing it replays the entrance. */}
              <ScrollArea className="sidebar-content" key={panel}>
                <div className="panel-view">
                  {panel === "spaces" ? spacesContent : panel === "hosts" ? hostsContent : snippetsContent}
                </div>
              </ScrollArea>
            </>
          )}
        </div>
      </aside>

      {overlays}
    </div>
  );
}
