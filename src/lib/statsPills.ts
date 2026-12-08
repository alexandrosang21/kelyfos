/**
 * The catalogue of pills the terminal status bar can show.
 *
 * One list, used both to render the bar and to build the picker in Settings —
 * so a pill can never exist in one place and be missing from the other, and the
 * display order is defined once.
 */
export interface StatPillDef {
  key: string;
  /** Shown on the pill itself. */
  label: string;
  /** Shown in the Settings picker, where there is room to say what it means. */
  description: string;
  /** The picker's heading this one sits under. */
  group: StatGroup;
}

export type StatGroup = "where" | "session" | "changes" | "tools";

/** Picker headings, in display order. Twenty-odd checkboxes in one block read
 *  as a wall; grouped, the three a user is likely to want are findable. */
export const STAT_GROUPS: { id: StatGroup; label: string }[] = [
  { id: "where", label: "Where" },
  { id: "session", label: "Claude session" },
  { id: "changes", label: "Changes" },
  { id: "tools", label: "Tools and tokens" },
];

export const STAT_PILLS: StatPillDef[] = [
  {
    key: "place",
    label: "place",
    description: "This computer, or the host the session is on",
    group: "where",
  },
  {
    key: "branch",
    label: "branch",
    description: "Current git branch of the terminal's directory",
    group: "where",
  },
  {
    key: "session",
    label: "session",
    description: "Time since the Claude session started, idle time included",
    group: "session",
  },
  {
    key: "working",
    label: "working",
    description: "Time Claude actually spent working, summed across turns",
    group: "session",
  },
  {
    key: "prompts",
    label: "prompts",
    description: "Things you asked for, not counting tool results",
    group: "session",
  },
  { key: "turns", label: "turns", description: "Completed turns", group: "session" },
  {
    key: "lines",
    label: "lines",
    description: "Lines added and removed by Claude's edits",
    group: "changes",
  },
  { key: "files", label: "files", description: "Files touched this session", group: "changes" },
  { key: "tools", label: "tools", description: "Tool calls made", group: "tools" },
  {
    key: "toolErrors",
    label: "tool errors",
    description: "Tool calls that came back as errors",
    group: "tools",
  },
  { key: "output", label: "out", description: "Output tokens", group: "tools" },
  {
    key: "input",
    label: "in",
    description: "Fresh input tokens, excluding cache reads",
    group: "tools",
  },
  {
    key: "cacheRead",
    label: "cache read",
    description: "Tokens served from the prompt cache",
    group: "tools",
  },
  {
    key: "cacheWrite",
    label: "cache write",
    description: "Tokens written to the prompt cache",
    group: "tools",
  },
  {
    key: "compactions",
    label: "compactions",
    description: "Times the conversation was compacted: a sign of context pressure",
    group: "tools",
  },
  {
    key: "rework",
    label: "rework",
    description: "Files you changed after Claude had edited them",
    group: "changes",
  },
  {
    key: "interrupted",
    label: "interrupted",
    description: "Tool calls interrupted before finishing",
    group: "tools",
  },
  {
    key: "sidechain",
    label: "subagent",
    description: "Messages from subagents inside this session",
    group: "session",
  },
  {
    key: "size",
    label: "transcript",
    description: "Size of the session's transcript file",
    group: "session",
  },
  { key: "model", label: "model", description: "Model, or models if it changed", group: "session" },
  {
    key: "version",
    label: "claude",
    description: "Claude Code version that wrote the session",
    group: "session",
  },
  {
    key: "id",
    label: "session id",
    description: "Session id: click it to copy it for --resume",
    group: "session",
  },
];

/**
 * Three facts out of the box: where the terminal is, its branch, and how long
 * the Claude session in it has been open. The bar used to start with all of
 * them on, which put twenty-one numbers under every terminal before the user
 * had asked for one; the rest are a tick away in Settings.
 */
export const DEFAULT_STAT_PILLS: string[] = ["place", "branch", "session"];

/** What DEFAULT_STAT_PILLS was before it was trimmed: every pill but "place",
 *  which did not exist yet. A stored list equal to this was never chosen, only
 *  inherited, so loading settings swaps it for the new default (see
 *  `settings.load`). Someone who ticked all of them by hand is caught too, and
 *  gets them back with the All button. */
export const LEGACY_DEFAULT_STAT_PILLS: string[] = STAT_PILLS.map((p) => p.key).filter(
  (k) => k !== "place"
);
