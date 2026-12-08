import { useMemo, useState } from "react";

import { goToConnection, openConnectionTerminal, openHostFiles } from "../../lib/openConnection";
import { openPresetTerminal } from "../../lib/openPreset";
import type { Connection } from "../../lib/types";
import { useConnectionsStore } from "../../stores/connections";
import { usePresetsStore } from "../../stores/presets";
import { useShellStore } from "../../stores/shell";
import { useTerminalsStore } from "../../stores/terminals";
import { useWorkspacesStore } from "../../stores/workspaces";
import { ConfirmDialog, type ConfirmRequest } from "../common/ConfirmDialog";
import { ContextMenu, type MenuItem } from "../common/ContextMenu";

/**
 * A host's right-click menu, the same from the panel's list and from the hosts
 * page's grid. The hook owns the menu and the confirm it can open, so each
 * place that lists hosts renders `overlays` once and calls `open` per row.
 * "Host key…" opens the Known hosts page on the host's keys.
 */
export function useHostMenu() {
  const connections = useConnectionsStore((s) => s.connections);
  const removeConnection = useConnectionsStore((s) => s.remove);
  const duplicateConnection = useConnectionsStore((s) => s.duplicate);
  const presets = usePresetsStore((s) => s.presets);
  const editHost = useShellStore((s) => s.editHost);
  const openKnownHosts = useShellStore((s) => s.openKnownHosts);

  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);
  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);

  const open = (e: React.MouseEvent, c: Connection) => {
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
        { label: "Host key…", onClick: () => openKnownHosts({ host: c.host, port: c.port }) },
        { label: "Edit…", onClick: () => editHost(c.id) },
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

  const overlays = (
    <>
      {menu && <ContextMenu {...menu} onClose={() => setMenu(null)} />}
      {confirming && <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />}
    </>
  );

  return { open, overlays };
}

/**
 * Hosts with a session open, and the state that best describes them. A host
 * can have several tabs, some live and some ended ("error"). One working tab
 * is what matters, so a live one outranks a failed one, and a failed one
 * outranks a clean end.
 */
export function useOpenHosts() {
  const openIds = useWorkspacesStore((s) => s.openIds);
  const byWorkspace = useTerminalsStore((s) => s.byWorkspace);
  const statuses = useTerminalsStore((s) => s.statuses);
  return useMemo(() => {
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
}
