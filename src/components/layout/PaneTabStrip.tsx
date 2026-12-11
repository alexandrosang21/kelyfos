import { useState } from "react";

import type { TerminalStatus } from "../../lib/types";
import { ClaudeMark } from "../common/ClaudeMark";
import { CrossIcon, GridIcon } from "../common/icons";
import { TabTitle } from "./TabTitle";

/** One tab as the strip draws it; WorkspaceView works these out from the
 *  tab's panes. */
export interface StripTab {
  id: string;
  /** The focused pane's name: a tab is called after what it is showing. */
  label: string;
  /** Every pane's state folded into one dot (aggregateStatus). */
  status: TerminalStatus;
  hint?: string;
  panes: number;
  /** The focused pane's host tag, as a stripe along the tab's foot. */
  tag?: { name: string; color: string };
  claude: boolean;
}

interface Props {
  tabs: StripTab[];
  active: string | null;
  /** The hosts area heads its strip with the way back to every host. */
  hosts?: { on: boolean; onClick: () => void };
  newTitle: string;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onNew: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onContextMenu: (id: string, e: React.MouseEvent) => void;
  onMove: (id: string, before: string | null) => void;
  /** A host or preset dragged from the sidebar onto the strip. */
  acceptsDrop: (e: React.DragEvent<HTMLElement>) => boolean;
  onDropItem: (e: React.DragEvent<HTMLElement>) => void;
}

const TAB_DRAG = "application/x-kelyfos-pane-tab";

/**
 * The row of tabs above a workspace's panes, as Herdr and Windows Terminal
 * draw it: each tab is a whole arrangement of panes, named after the one in
 * focus, with a count when it holds more than one. The pane heads below it
 * carry each terminal's own name, state and buttons.
 *
 * Tabs reorder by dragging them along the strip. That is a drag of the tab
 * itself, not of a terminal, so it never reaches FlexLayout.
 */
export function PaneTabStrip(p: Props) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropOn, setDropOn] = useState<string | null>(null);
  const [itemOver, setItemOver] = useState(false);

  return (
    <div
      className={`pane-tabs${itemOver ? " drop-target" : ""}`}
      role="tablist"
      onDragOver={(e) => {
        if (dragging || !p.acceptsDrop(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setItemOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setItemOver(false);
      }}
      onDrop={(e) => {
        setItemOver(false);
        if (dragging) return;
        if (!p.acceptsDrop(e)) return;
        e.preventDefault();
        p.onDropItem(e);
      }}
    >
      {p.hosts && (
        <button
          className={`hosts-home-tab${p.hosts.on ? " on" : ""}`}
          aria-pressed={p.hosts.on}
          title="Every host"
          onClick={p.hosts.onClick}
        >
          <GridIcon size={14} />
          Hosts
        </button>
      )}
      {p.tabs.map((t) => (
        <div
          key={t.id}
          role="tab"
          aria-selected={t.id === p.active}
          tabIndex={t.id === p.active ? 0 : -1}
          className={`pane-tab${t.id === p.active ? " on" : ""}${dropOn === t.id ? " drop-before" : ""}`}
          title={t.hint}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData(TAB_DRAG, t.id);
            e.dataTransfer.effectAllowed = "move";
            setDragging(t.id);
          }}
          onDragEnd={() => {
            setDragging(null);
            setDropOn(null);
          }}
          onDragOver={(e) => {
            if (!dragging || dragging === t.id) return;
            e.preventDefault();
            setDropOn(t.id);
          }}
          onDrop={(e) => {
            if (!dragging) return;
            e.preventDefault();
            e.stopPropagation();
            if (dragging !== t.id) p.onMove(dragging, t.id);
            setDragging(null);
            setDropOn(null);
          }}
          onClick={() => p.onSelect(t.id)}
          // Middle click closes, as on every tab strip people already use.
          onAuxClick={(e) => {
            if (e.button !== 1) return;
            e.preventDefault();
            p.onClose(t.id);
          }}
          onMouseDown={(e) => {
            if (e.button === 1) e.preventDefault();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              p.onSelect(t.id);
            }
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            p.onContextMenu(t.id, e);
          }}
        >
          <span className={`status-dot ${t.status}`} />
          <TabTitle name={t.label} />
          {t.panes > 1 && (
            <span className="pane-tab-count" title={`${t.panes} panes`}>
              {t.panes}
            </span>
          )}
          {t.claude && <ClaudeMark title="Claude is open here" />}
          <button
            className="pane-tab-close"
            title={t.panes > 1 ? `Close the tab and its ${t.panes} panes` : "Close"}
            aria-label="Close tab"
            onClick={(e) => {
              e.stopPropagation();
              p.onClose(t.id);
            }}
          >
            <CrossIcon size={12} />
          </button>
          {t.tag && <span className="pane-tab-tag" style={{ background: t.tag.color }} title={t.tag.name} />}
        </div>
      ))}
      <button
        className="pane-tabs-new"
        title={p.newTitle}
        aria-label={p.newTitle}
        onDragOver={(e) => {
          if (!dragging) return;
          e.preventDefault();
        }}
        onDrop={(e) => {
          if (!dragging) return;
          e.preventDefault();
          e.stopPropagation();
          p.onMove(dragging, null);
          setDragging(null);
          setDropOn(null);
        }}
        onClick={p.onNew}
      >
        ＋
      </button>
    </div>
  );
}
