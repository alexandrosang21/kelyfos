/**
 * The keys that split the focused pane, read in App (useSplitHotkeys) and
 * shown in the pane head's tooltips, so the two cannot disagree.
 *
 * Elsewhere Alt+Shift+= and Alt+Shift+-, Windows Terminal's keys, matched on
 * `code` (the physical key) since the character they type differs by layout;
 * neither means anything to a shell there. On a Mac those same keys are how ±
 * and — are typed, so taking them stole both from every field and shell;
 * there it is iTerm's Cmd+D and Cmd+Shift+D, which no terminal program ever
 * receives.
 */
const IS_MAC = navigator.platform.toLowerCase().includes("mac");

export const SPLIT_KEYS = IS_MAC
  ? { right: "⌘D", down: "⌘⇧D" }
  : { right: "Alt Shift =", down: "Alt Shift -" };

export function splitDirection(e: KeyboardEvent): "right" | "down" | null {
  if (IS_MAC) {
    if (!e.metaKey || e.altKey || e.ctrlKey || e.code !== "KeyD") return null;
    return e.shiftKey ? "down" : "right";
  }
  if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return null;
  return e.code === "Equal" ? "right" : e.code === "Minus" ? "down" : null;
}
