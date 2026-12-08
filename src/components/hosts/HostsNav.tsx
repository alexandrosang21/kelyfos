import type { ReactNode } from "react";

import { useConnectionsStore } from "../../stores/connections";
import { usePresetsStore } from "../../stores/presets";
import { useShellStore, type HostsPage } from "../../stores/shell";
import { FingerprintIcon, ForwardIcon, GridIcon, PresetIcon } from "../common/icons";
import { useHostsPageInFront } from "./useHostsPage";

/**
 * Hosts mode's panel: its pages, as Termius lists its vault beside the
 * hosts, in place of the list of hosts the panel used to be. The hosts
 * themselves are the first page, as cards. Shown only while a page is in
 * front; a session takes the whole width.
 */
export function HostsNav() {
  const connections = useConnectionsStore((s) => s.connections);
  const presets = usePresetsStore((s) => s.presets);
  const showHostsPage = useShellStore((s) => s.showHostsPage);
  const current = useHostsPageInFront()?.page;

  const forwards = connections.reduce((n, c) => n + c.forwards.length, 0);
  const pages: { id: HostsPage; title: string; icon: ReactNode; count?: number }[] = [
    { id: "hosts", title: "Hosts", icon: <GridIcon size={16} />, count: connections.length },
    { id: "forwarding", title: "Port forwarding", icon: <ForwardIcon size={16} />, count: forwards || undefined },
    { id: "known", title: "Known hosts", icon: <FingerprintIcon size={16} /> },
    { id: "presets", title: "Presets", icon: <PresetIcon size={16} />, count: presets.length || undefined },
  ];

  return (
    <nav className="settings-nav sidebar-content" aria-label="Hosts pages">
      {pages.map((p) => (
        <button
          key={p.id}
          className={`sidebar-item settings-nav-item${current === p.id ? " active" : ""}`}
          aria-current={current === p.id ? "page" : undefined}
          onClick={() => showHostsPage(p.id)}
        >
          {p.icon}
          <span className="item-name">{p.title}</span>
          {p.count !== undefined && <span className="hosts-nav-count">{p.count}</span>}
        </button>
      ))}
    </nav>
  );
}
