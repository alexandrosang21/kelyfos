import type { TerminalDef } from "../../lib/types";
import { useTerminalsStore } from "../../stores/terminals";
import { TerminalStatsBar } from "../terminal/TerminalStatsBar";
import { XtermView } from "../terminal/XtermView";

/** Actions live in the layout tab; the pane is the terminal plus the status
 *  bar of facts about it. The bar sits under the terminal, outside the xterm
 *  surface, where a status bar is looked for and where it does not push the
 *  shell's output down by a row. */
export function TerminalPane({ terminal }: { terminal: TerminalDef }) {
  const epoch = useTerminalsStore((s) => s.epochs[terminal.id] ?? 0);
  return (
    <div className="terminal-pane">
      <XtermView
        key={epoch}
        terminalId={terminal.id}
        connectionId={terminal.connectionId}
        workspaceId={terminal.workspaceId}
        shell={terminal.shell}
      />
      <TerminalStatsBar terminalId={terminal.id} connectionId={terminal.connectionId} />
    </div>
  );
}
