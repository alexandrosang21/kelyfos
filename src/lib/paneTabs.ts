import type { IJsonModel, IJsonRowNode, IJsonTabNode, IJsonTabSetNode } from "flexlayout-react";

/**
 * A workspace's grid as Herdr lays it out: a row of tabs, and in each tab a
 * split of panes, one terminal (or Files view) per pane. Each tab is a
 * FlexLayout model of its own whose tabsets hold exactly one tab, drawn as
 * the pane's head (`tabSetEnableSingleTabStretch`) rather than a tab strip.
 *
 * Saved verbatim into `workspaces.layout`. Before this, the column held one
 * FlexLayout model whose tabsets each carried a strip of terminals;
 * `readSavedPanes` turns that into this shape the first time it is read, and
 * the next save replaces it.
 */
export interface SavedPaneTab {
  id: string;
  layout: IJsonModel;
}

export interface SavedPanes {
  /** Marks this shape: the older one has no `kind`, only FlexLayout's keys. */
  kind: "pane-tabs";
  active: string | null;
  tabs: SavedPaneTab[];
}

/** Keeps a pane from being dragged shut against the edge of its tab. */
const MIN_PANE_SIZE = 20;

/**
 * Applied to every tab's model, saved ones included, so a change here reaches
 * layouts saved before it.
 *
 * - Single-tab stretch draws a pane's one tab as a header across the pane,
 *   with its close button moved into the toolbar beside maximize; that close
 *   needs `tabSetEnableCloseButton`, which FlexLayout defaults off.
 * - Maximize shows only once there are two panes (FlexLayout's own rule).
 */
export const PANE_GLOBAL_ATTRS = {
  tabEnableRename: false,
  tabSetEnableSingleTabStretch: true,
  tabSetEnableCloseButton: true,
  tabSetEnableMaximize: true,
  tabSetMinWidth: MIN_PANE_SIZE,
  tabSetMinHeight: MIN_PANE_SIZE,
};

/** A tab's layout: one pane holding `tab`, or one empty pane. */
export function singlePaneLayout(tab?: IJsonTabNode): IJsonModel {
  return {
    global: PANE_GLOBAL_ATTRS,
    borders: [],
    layout: {
      type: "row",
      children: [{ type: "tabset", weight: 100, children: tab ? [tab] : [] }],
    },
  };
}

export function isSavedPanes(raw: unknown): raw is SavedPanes {
  return (
    !!raw &&
    typeof raw === "object" &&
    (raw as SavedPanes).kind === "pane-tabs" &&
    Array.isArray((raw as SavedPanes).tabs)
  );
}

/**
 * Whatever `workspaces.layout` holds, as tabs of panes. Anything unreadable
 * gives no tabs at all: the terminals themselves live in their own table, and
 * WorkspaceView gives each one it finds no pane for a tab of its own, so a
 * lost layout costs the arrangement and never a terminal.
 */
export function readSavedPanes(raw: unknown): SavedPanes {
  if (isSavedPanes(raw)) {
    const tabs = raw.tabs.filter(
      (t) => t && typeof t.id === "string" && t.layout && typeof t.layout === "object" && t.layout.layout
    );
    const active = tabs.some((t) => t.id === raw.active) ? raw.active : (tabs[0]?.id ?? null);
    return { kind: "pane-tabs", active, tabs };
  }
  if (raw && typeof raw === "object" && (raw as IJsonModel).layout) {
    return fromSingleModel(raw as IJsonModel);
  }
  return { kind: "pane-tabs", active: null, tabs: [] };
}

/**
 * The one-model layout from before tabs held panes. Its split is kept as the
 * first tab, each pane keeping the terminal that was selected in it; every
 * other terminal of a pane's strip gets a tab of its own after that one, in
 * the order the strips listed them. Files tabs are dropped on the way: they
 * last a session (stores/fileTabs), so none of them survives to a restart
 * anyway, and keeping one would cost the terminal beside it its pane.
 */
export function fromSingleModel(json: IJsonModel): SavedPanes {
  const loose: IJsonTabNode[] = [];
  const keep = (node: IJsonRowNode | IJsonTabSetNode): IJsonRowNode | IJsonTabSetNode | null => {
    if (node.type === "tabset") {
      const all = ((node as IJsonTabSetNode).children ?? []).filter(
        (c) => c && c.type === "tab" && c.component !== "files"
      );
      if (!all.length) return null;
      // `selected` indexes the strip as saved, Files tabs included.
      const saved = (node as IJsonTabSetNode).children ?? [];
      const picked = saved[(node as IJsonTabSetNode).selected ?? 0];
      const chosen = picked && all.includes(picked) ? picked : all[0];
      for (const t of all) if (t !== chosen) loose.push(t);
      return { ...(node as IJsonTabSetNode), children: [chosen], selected: 0 };
    }
    const children = ((node as IJsonRowNode).children ?? [])
      .map(keep)
      .filter((c): c is IJsonRowNode | IJsonTabSetNode => c !== null);
    if (!children.length) return null;
    return { ...(node as IJsonRowNode), children };
  };

  const root = json.layout ? keep(json.layout) : null;
  const tabs: SavedPaneTab[] = [];
  if (root) {
    tabs.push({
      id: crypto.randomUUID(),
      layout: {
        global: PANE_GLOBAL_ATTRS,
        borders: [],
        // A tabset at the root is not a layout FlexLayout loads; a row is.
        layout: root.type === "row" ? (root as IJsonRowNode) : { type: "row", children: [root] },
      },
    });
  }
  for (const t of loose) tabs.push({ id: crypto.randomUUID(), layout: singlePaneLayout(t) });
  return { kind: "pane-tabs", active: tabs[0]?.id ?? null, tabs };
}
