/**
 * Each mounted WorkspaceView publishes a handle here so code outside the
 * FlexLayout tree (the quick search palette) can act on a workspace's grid —
 * the tabs and their models are local to the view and never leave it.
 */
export interface WorkspaceHandle {
  /** Bring forward the tab a terminal is in and focus its pane. */
  focusTerminal: (terminalId: string) => void;
  /** Open a local terminal in a new tab, where the focused pane is. */
  openTerminal: () => void;
  /**
   * Close the terminal in the focused pane. Returns false when the
   * workspace has nothing to close, so the caller can tell "closed one" from
   * "there was none" — Cmd+W must do nothing rather than fall through.
   */
  closeActiveTerminal: () => boolean;
  /** The terminal in the focused pane, if any. */
  activeTerminal: () => string | null;
  /** The next tab (1) or the previous one (-1), wrapping round. */
  cycleTab: (step: 1 | -1) => void;
  /**
   * Open a new pane beside the focused one ("right") or under it ("down"),
   * in the same tab, holding a terminal like the one there: the same
   * directory in a space, the same host in the hosts area.
   */
  splitActive: (direction: SplitDirection) => void;
}

export type SplitDirection = "right" | "down";

const handles = new Map<string, WorkspaceHandle>();

export function registerWorkspace(id: string, handle: WorkspaceHandle) {
  handles.set(id, handle);
  return () => {
    // Only drop the entry if it is still ours; a remount may have replaced it.
    if (handles.get(id) === handle) handles.delete(id);
  };
}

export function getWorkspace(id: string | null | undefined) {
  return id ? handles.get(id) : undefined;
}

/**
 * A workspace that was not open yet mounts a frame or two after being opened,
 * so an action aimed at it has to wait for its handle to appear.
 */
export function whenWorkspaceReady(
  id: string,
  run: (handle: WorkspaceHandle) => void,
  attempts = 30
) {
  const handle = handles.get(id);
  if (handle) {
    run(handle);
    return;
  }
  if (attempts <= 0) return;
  requestAnimationFrame(() => whenWorkspaceReady(id, run, attempts - 1));
}
