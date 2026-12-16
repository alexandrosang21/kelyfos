import { useEffect, useRef, useState, type ReactNode } from "react";
import { open as openFileDialog, save as saveFileDialog } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { ipc } from "../../lib/ipc";
import {
  exportAll,
  importAll,
  parseBackup,
  previewBackup,
  type BackupPreview,
  type ParsedBackup,
} from "../../lib/backup";
import { noAutoAssist } from "../../lib/inputProps";
import {
  backupAndInstall,
  checkForUpdate,
  currentVersion,
  formatBytes,
  restartToInstall,
  type CheckResult,
  type InstallProgress,
} from "../../lib/updater";
import {
  getTheme,
  PALETTE_KEYS,
  PALETTE_LABELS,
  themes,
  type AppTheme,
} from "../../lib/themes";
import { useConnectionsStore } from "../../stores/connections";
import { usePresetsStore } from "../../stores/presets";
import { MAX_SCROLLBACK, MIN_SCROLLBACK, useSettingsStore } from "../../stores/settings";
import { useShellStore, type SettingsSection } from "../../stores/shell";
import { useWorkspacesStore } from "../../stores/workspaces";
import { ColorField } from "../common/ColorField";
import { Select } from "../common/Select";
import { ClaudePanel, StatusBarSettings } from "../dialogs/ClaudePanel";
import { ImportPreviewDialog } from "../dialogs/ImportPreviewDialog";
import { ModsSettings } from "../dialogs/ModsSettings";
import { SyncSettings } from "../dialogs/SyncSettings";
import { VariablesEditor } from "../dialogs/VariablesEditor";
import { SettingRow, SettingsGroup, Switch } from "./parts";

/** Settings that only mean something on some platforms are shown only there. */
const isWindows = navigator.platform.toLowerCase().includes("win");

/** `C:\Windows\system32\cmd.exe` → `cmd.exe`, `/bin/zsh` → `zsh`. */
function shellName(path: string) {
  return path.split(/[\\/]/).pop() || path;
}

/**
 * Palette fields in display order, interleaved so that a two-column row-flow
 * grid puts each normal color beside its bright counterpart (black next to
 * bright black, and so on).
 */
const PALETTE_ROWS: string[] = PALETTE_KEYS.slice(0, 8).flatMap((key, i) => [
  key,
  PALETTE_KEYS[i + 8],
]);

/** A font renders the nearest weight it actually ships, so offering the full
 *  CSS range is harmless even for families with only one or two cuts. */
const WEIGHTS = [
  { value: 100, label: "100 · Thin" },
  { value: 200, label: "200 · Extra Light" },
  { value: 300, label: "300 · Light" },
  { value: 400, label: "400 · Normal" },
  { value: 500, label: "500 · Medium" },
  { value: 600, label: "600 · Semi Bold" },
  { value: 700, label: "700 · Bold" },
  { value: 800, label: "800 · Extra Bold" },
  { value: 900, label: "900 · Black" },
];

const strokeIcon = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);

/**
 * The pages, in the order the list shows them. `advanced` pages appear only
 * with "Show all settings" on: most people set a shell, a theme and a font and
 * never come back, and the rest stays one switch away, not gone.
 */
export const SETTINGS_PAGES: {
  id: SettingsSection;
  title: string;
  intro: string;
  icon: ReactNode;
  advanced?: boolean;
}[] = [
  {
    id: "terminal",
    title: "Terminal",
    intro: "The shell new terminals start in, how they behave, and the facts shown under them.",
    icon: strokeIcon(<><rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="m7.5 10 3 2-3 2M13 15h4" /></>),
  },
  {
    id: "appearance",
    title: "Appearance",
    intro: "The terminal's colours and type. The app around it keeps its own look; the accent is yours to change.",
    icon: strokeIcon(<><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17Z" fill="currentColor" stroke="none" /></>),
  },
  {
    id: "claude",
    title: "Agents",
    intro: "Claude Code, if it is installed. On a computer without it, nothing here changes how Kelyfos behaves.",
    icon: strokeIcon(<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.5 2.5M15.2 15.2l2.5 2.5M6.3 17.7l2.5-2.5M15.2 8.8l2.5-2.5" />),
  },
  {
    id: "variables",
    title: "Variables",
    intro: "Global variables, used as ${NAME} in startup commands. A space or a terminal can override them.",
    icon: strokeIcon(<path d="M8 4c-2 0-2.5 1.5-2.5 3v2.5C5.5 11 4.5 12 3 12c1.5 0 2.5 1 2.5 2.5V17c0 1.5.5 3 2.5 3M16 4c2 0 2.5 1.5 2.5 3v2.5c0 1.5 1 2.5 2.5 2.5-1.5 0-2.5 1-2.5 2.5V17c0 1.5-.5 3-2.5 3" />),
    advanced: true,
  },
  {
    id: "sync",
    title: "Sync",
    intro: "Hosts and snippets kept the same on each computer, through a folder you already sync.",
    icon: strokeIcon(<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4" />),
  },
  {
    id: "mods",
    title: "Mods",
    intro: "Stylesheets and sandboxed scripts from your mods folder, each with only the permissions you give it.",
    icon: strokeIcon(<path d="M10 3h4v3a2 2 0 1 0 4 0V3h3v7h-3a2 2 0 1 0 0 4h3v7h-7v-3a2 2 0 1 0-4 0v3H3v-7h3a2 2 0 1 0 0-4H3V3h7Z" />),
  },
  {
    id: "advanced",
    title: "Backup and updates",
    intro: "Everything in one file, and new versions when you ask for them.",
    icon: strokeIcon(<path d="M12 3v12M7 10l5 5 5-5M4 17v2.5A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5V17" />),
  },
];

/** The list of pages, in the sidebar's panel while Settings is open. */
export function SettingsNav() {
  const section = useShellStore((s) => s.settings);
  const openSettings = useShellStore((s) => s.openSettings);
  const showAll = useSettingsStore((st) => st.ui.settingsShowAll ?? false);
  const setUi = useSettingsStore((s) => s.setUi);
  const pages = SETTINGS_PAGES.filter((p) => showAll || !p.advanced);

  return (
    <>
      <nav className="settings-nav sidebar-content" aria-label="Settings pages">
        {pages.map((p) => (
          <button
            key={p.id}
            className={`sidebar-item settings-nav-item${section === p.id ? " active" : ""}`}
            aria-current={section === p.id ? "page" : undefined}
            onClick={() => openSettings(p.id)}
          >
            {p.icon}
            <span className="item-name">{p.title}</span>
          </button>
        ))}
      </nav>
      <div className="settings-nav-foot">
        <span>Show all settings</span>
        <Switch
          on={showAll}
          label="Show all settings"
          onChange={(on) => {
            setUi({ settingsShowAll: on });
            // Hiding the page on screen would leave the list with nothing lit.
            const current = SETTINGS_PAGES.find((p) => p.id === section);
            if (!on && current?.advanced) openSettings("terminal");
          }}
        />
      </div>
    </>
  );
}

/**
 * Settings as a page over the work area, opened from the rail. It used to be a
 * 560px modal holding seven accordion sections, which put the longest page
 * (Claude's consent text) in the narrowest box in the app. Terminals keep
 * running underneath; Escape or any rail item closes it.
 */
export function SettingsView() {
  const section = useShellStore((s) => s.settings) ?? "terminal";
  const closeSettings = useShellStore((s) => s.closeSettings);
  const page = SETTINGS_PAGES.find((p) => p.id === section) ?? SETTINGS_PAGES[0];
  const scroller = useRef<HTMLDivElement>(null);

  // A new page starts at its top, not where the last one was scrolled to.
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [section]);

  // Escape closes the page, unless a dialog opened from it is in front: that
  // dialog's own Escape comes first.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (document.querySelector(".modal-backdrop, .quick-search-backdrop")) return;
      closeSettings();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeSettings]);

  return (
    <div className="settings-view" ref={scroller}>
      {/* Keyed by page, so each one replays the entrance. */}
      <div className="settings-page" key={page.id}>
        <header className="settings-page-head">
          <h2>{page.title}</h2>
          <p>{page.intro}</p>
        </header>
        {page.id === "terminal" && <TerminalPage />}
        {page.id === "appearance" && <AppearancePage />}
        {page.id === "claude" && <ClaudePanel />}
        {page.id === "variables" && (
          <SettingsGroup>
            <SettingRow stack>
              <VariablesEditor scope="global" ownerId={null} />
            </SettingRow>
          </SettingsGroup>
        )}
        {page.id === "sync" && (
          <SettingsGroup>
            <SettingRow stack>
              <SyncSettings />
            </SettingRow>
          </SettingsGroup>
        )}
        {page.id === "mods" && (
          <SettingsGroup>
            <SettingRow stack>
              <ModsSettings />
            </SettingRow>
          </SettingsGroup>
        )}
        {page.id === "advanced" && <BackupPage />}
      </div>
    </div>
  );
}

function TerminalPage() {
  const terminal = useSettingsStore((s) => s.terminal);
  const setTerminal = useSettingsStore((s) => s.setTerminal);
  const showAll = useSettingsStore((st) => st.ui.settingsShowAll ?? false);
  const [shells, setShells] = useState<string[]>([]);
  const [scrollbackDraft, setScrollbackDraft] = useState<string | null>(null);
  // The actual default, named: on Windows it is COMSPEC (cmd.exe on almost
  // every machine), and the label used to say "$SHELL" there as well.
  const [defaultShell, setDefaultShell] = useState("");

  useEffect(() => {
    ipc.shellsList().then(setShells).catch(() => setShells([]));
    ipc.shellDefault().then(setDefaultShell).catch(() => setDefaultShell(""));
  }, []);

  const browseDefaultKey = async () => {
    const path = await openFileDialog({
      multiple: false,
      title: "Select default private key",
    });
    if (typeof path === "string") setTerminal({ defaultKeyPath: path });
  };

  return (
    <>
      <SettingsGroup title="Shell and keys">
        <SettingRow label="Default shell" hint="What a new terminal in a space starts.">
          <Select
            style={{ width: 260 }}
            value={terminal.shell}
            onChange={(shell) => setTerminal({ shell })}
            options={[
              {
                value: "",
                label: defaultShell
                  ? `Default: ${shellName(defaultShell)}`
                  : isWindows
                    ? "Default (COMSPEC)"
                    : "Default: login shell ($SHELL)",
              },
              ...shells.map((s) => ({ value: s, label: s })),
            ]}
          />
        </SettingRow>
        <SettingRow
          stack
          label="Default private SSH key"
          hint="Pre-filled as the key file when you create a new SSH-key connection."
        >
          <div className="form-inline">
            <input
              {...noAutoAssist}
              readOnly
              className="mono"
              value={terminal.defaultKeyPath}
              placeholder="No default: new connections start empty"
              style={{ flex: 1, cursor: "pointer" }}
              title={terminal.defaultKeyPath || undefined}
              onClick={browseDefaultKey}
            />
            <button className="btn" onClick={browseDefaultKey}>Browse…</button>
            {terminal.defaultKeyPath && (
              <button className="btn ghost" onClick={() => setTerminal({ defaultKeyPath: "" })}>
                Clear
              </button>
            )}
          </div>
        </SettingRow>
      </SettingsGroup>

      {showAll && (
        <SettingsGroup title="Behaviour">
          {/* zsh and bash only, so on Windows a switch that can do nothing is
              left out rather than shown working. The stored value is kept. */}
          {!isWindows && (
            <SettingRow
              label="Track when commands start and whether they fail"
              hint="Lets a tab show a real busy indicator and flag a command that exited with an error. Your own startup files are loaded first and are never modified. zsh and bash only; takes effect in new terminals."
            >
              <Switch
                on={terminal.shellIntegration}
                label="Shell integration"
                onChange={(on) => setTerminal({ shellIntegration: on })}
              />
            </SettingRow>
          )}
          <SettingRow
            label="Color URLs and IP addresses in plain output"
            hint="Only text a program left uncolored is touched, and never inside a full-screen program such as vim, htop or tmux. Applies to output that arrives from now on."
          >
            <Switch
              on={terminal.highlightOutput}
              label="Highlight output"
              onChange={(on) => setTerminal({ highlightOutput: on })}
            />
          </SettingRow>
          <SettingRow
            label="Copy text as soon as it is selected"
            hint="Releasing the mouse after a selection puts the text on the clipboard. Ctrl C copies either way."
          >
            <Switch
              on={terminal.copyOnSelect}
              label="Copy on select"
              onChange={(on) => setTerminal({ copyOnSelect: on })}
            />
          </SettingRow>
          <SettingRow
            label="Scrollback lines"
            htmlFor="scrollback"
            hint="History kept per terminal. A full 10,000 lines of a wide pane is around 25 MB, so many busy tabs add up; lowering it trims open terminals too."
          >
            <input
              {...noAutoAssist}
              id="scrollback"
              type="number"
              className="num"
              min={MIN_SCROLLBACK}
              max={MAX_SCROLLBACK}
              step={1000}
              value={scrollbackDraft ?? terminal.scrollback}
              // Applied on leaving the field, not per keystroke: the stored value
              // is clamped, and typing 5000 would otherwise pass through 5 (and
              // become 500) on the way.
              onChange={(e) => setScrollbackDraft(e.target.value)}
              onBlur={() => {
                if (scrollbackDraft !== null) setTerminal({ scrollback: Number(scrollbackDraft) });
                setScrollbackDraft(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              }}
            />
          </SettingRow>
        </SettingsGroup>
      )}

      <StatusBarSettings />
    </>
  );
}

/** A theme as the user will see it: its own background, prompt and a listing. */
function ThemeCard({
  theme,
  selected,
  onPick,
  onDelete,
}: {
  theme: AppTheme;
  selected: boolean;
  onPick: () => void;
  onDelete?: () => void;
}) {
  const t = theme.terminal;
  return (
    <div className={`theme-card${selected ? " selected" : ""}`}>
      <button className="theme-card-pick" aria-pressed={selected} onClick={onPick}>
        <span className="theme-preview" style={{ background: t.background, color: t.foreground }}>
          <span>
            <span style={{ color: t.cyan }}>~/acme</span> <span style={{ color: t.brightBlack }}>$</span> git status
          </span>
          <span>
            <span style={{ color: t.green }}>main</span> <span style={{ color: t.red }}>2 changed</span>{" "}
            <span style={{ color: t.yellow }}>1 new</span>
          </span>
        </span>
        <span className="theme-card-name">{theme.name}</span>
      </button>
      {onDelete && (
        <button className="theme-card-delete icon-btn" title="Delete this saved theme" onClick={onDelete}>
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      )}
    </div>
  );
}

function AppearancePage() {
  const ui = useSettingsStore((s) => s.ui);
  const terminal = useSettingsStore((s) => s.terminal);
  const setUi = useSettingsStore((s) => s.setUi);
  const setTerminal = useSettingsStore((s) => s.setTerminal);
  const showAll = useSettingsStore((st) => st.ui.settingsShowAll ?? false);
  const customThemes = useSettingsStore((s) => s.customThemes);
  const saveCustomTheme = useSettingsStore((s) => s.saveCustomTheme);
  const deleteCustomTheme = useSettingsStore((s) => s.deleteCustomTheme);
  const [fonts, setFonts] = useState<{ monospace: string[]; all: string[] }>({
    monospace: [],
    all: [],
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [themeName, setThemeName] = useState("");

  useEffect(() => {
    ipc.fontsList().then(setFonts).catch(() => setFonts({ monospace: [], all: [] }));
  }, []);

  const base = getTheme(ui.themeId);
  const themeTerminal = base.terminal;
  // Keep a value the scan didn't return (a legacy CSS stack, or a font that has
  // since been uninstalled) selectable, so opening Settings never silently
  // rewrites the user's choice.
  // Monospace only: a terminal is a character grid, and a proportional family
  // throws the columns off it.
  const fontList = fonts.monospace.includes(terminal.fontFamily)
    ? fonts.monospace
    : [terminal.fontFamily, ...fonts.monospace];
  const overrideCount =
    Object.keys(terminal.palette).length +
    (terminal.foreground ? 1 : 0) +
    (terminal.background ? 1 : 0);

  const setSlot = (key: string, value: string | undefined) => {
    const palette = { ...terminal.palette };
    if (value === undefined) delete palette[key];
    else palette[key] = value;
    setTerminal({ palette });
  };

  /** Bake the current theme plus every override into a standalone theme. */
  const saveAsTheme = () => {
    const name = themeName.trim();
    if (!name) return;
    const theme: AppTheme = {
      id: `custom-${crypto.randomUUID()}`,
      name,
      ui: { ...base.ui, ...(ui.accent ? { accent: ui.accent } : {}) },
      terminal: {
        ...base.terminal,
        ...terminal.palette,
        ...(terminal.foreground ? { foreground: terminal.foreground } : {}),
        ...(terminal.background ? { background: terminal.background } : {}),
      },
    };
    saveCustomTheme(theme);
    setThemeName("");
  };

  return (
    <>
      <section className="settings-group">
        <h3>Terminal theme</h3>
        <div className="theme-grid">
          {themes.map((t) => (
            <ThemeCard
              key={t.id}
              theme={t}
              selected={ui.themeId === t.id}
              onPick={() => setUi({ themeId: t.id })}
            />
          ))}
          {customThemes.map((t) => (
            <ThemeCard
              key={t.id}
              theme={t}
              selected={ui.themeId === t.id}
              onPick={() => setUi({ themeId: t.id })}
              onDelete={() => deleteCustomTheme(t.id)}
            />
          ))}
        </div>
      </section>

      <SettingsGroup title="Colour">
        <SettingRow label="Accent" hint="Focus, switches, selection and the terminal cursor.">
          <ColorField
            value={ui.accent}
            fallback={base.ui.accent}
            onChange={(accent) => setUi({ accent })}
          />
        </SettingRow>
        {showAll && (
          <>
            {/* Next to the theme they override, not down with the font
                controls: all three answer "what colour is this". */}
            <SettingRow label="Foreground override" hint="The terminal's text colour, over the theme's.">
              <ColorField
                value={terminal.foreground}
                fallback={themeTerminal.foreground ?? "#ffffff"}
                onChange={(foreground) => setTerminal({ foreground })}
              />
            </SettingRow>
            <SettingRow label="Background override" hint="The terminal's background, over the theme's.">
              <ColorField
                value={terminal.background}
                fallback={themeTerminal.background ?? "#000000"}
                onChange={(background) => setTerminal({ background })}
              />
            </SettingRow>
          </>
        )}
      </SettingsGroup>

      <SettingsGroup title="Type">
        <SettingRow label="Font family" hint="Monospace fonts installed on this computer.">
          <Select
            style={{ width: 260 }}
            value={terminal.fontFamily}
            title={terminal.fontFamily}
            onChange={(fontFamily) => setTerminal({ fontFamily })}
            // A stored CSS stack (the default is one) reads as its first family.
            options={fontList.map((f) => ({ value: f, label: f.split(",")[0].replace(/['"]/g, "").trim(), font: f }))}
          />
        </SettingRow>
        <SettingRow label="Font size" htmlFor="font-size" hint="Ctrl + and Ctrl − change it from anywhere; Ctrl 0 resets it.">
          <input
            {...noAutoAssist}
            id="font-size"
            className="num"
            type="number"
            min={8}
            max={32}
            value={terminal.fontSize}
            onChange={(e) => setTerminal({ fontSize: Number(e.target.value) || 13 })}
          />
        </SettingRow>
        {showAll && (
          <>
            <SettingRow label="Font weight">
              <Select
                style={{ width: 200 }}
                value={String(terminal.fontWeight)}
                onChange={(v) => setTerminal({ fontWeight: Number(v) })}
                options={WEIGHTS.map((w) => ({ value: String(w.value), label: w.label }))}
              />
            </SettingRow>
            <SettingRow label="Bold weight" hint="For text the shell marks bold.">
              <Select
                style={{ width: 200 }}
                value={String(terminal.fontWeightBold)}
                onChange={(v) => setTerminal({ fontWeightBold: Number(v) })}
                options={WEIGHTS.map((w) => ({ value: String(w.value), label: w.label }))}
              />
            </SettingRow>
            <SettingRow label="Line height" htmlFor="line-height">
              <input
                {...noAutoAssist}
                id="line-height"
                className="num"
                type="number"
                step={0.05}
                min={1}
                max={2}
                value={terminal.lineHeight}
                onChange={(e) => setTerminal({ lineHeight: Number(e.target.value) || 1.25 })}
              />
            </SettingRow>
            <SettingRow label="Padding" htmlFor="padding" hint="Space between the text and the pane's edge, in pixels.">
              <input
                {...noAutoAssist}
                id="padding"
                className="num"
                type="number"
                min={0}
                max={40}
                value={terminal.padding}
                onChange={(e) => setTerminal({ padding: Number(e.target.value) || 0 })}
              />
            </SettingRow>
            <SettingRow label="Cursor">
              <Select
                style={{ width: 200 }}
                value={terminal.cursorStyle}
                onChange={(v) => setTerminal({ cursorStyle: v as "block" | "underline" | "bar" })}
                options={[
                  { value: "block", label: "Block" },
                  { value: "underline", label: "Underline" },
                  { value: "bar", label: "Bar" },
                ]}
              />
            </SettingRow>
            <SettingRow label="Cursor blink">
              <Switch
                on={terminal.cursorBlink}
                label="Cursor blink"
                onChange={(on) => setTerminal({ cursorBlink: on })}
              />
            </SettingRow>
          </>
        )}
      </SettingsGroup>

      {showAll && (
        <SettingsGroup title="Palette">
          <SettingRow
            label="The sixteen ANSI colours"
            hint={overrideCount > 0 ? `${overrideCount} changed from the theme.` : "As the theme sets them."}
          >
            <button
              className="btn ghost"
              aria-expanded={paletteOpen}
              onClick={() => setPaletteOpen((v) => !v)}
            >
              {paletteOpen ? "Hide" : "Edit"}
            </button>
          </SettingRow>
          {paletteOpen && (
            <>
              <SettingRow stack>
                <div className="palette-grid">
                  {PALETTE_ROWS.map((key) => (
                    <div className="form-row" key={key}>
                      <label>{PALETTE_LABELS[key]}</label>
                      <ColorField
                        value={terminal.palette[key]}
                        fallback={(base.terminal as Record<string, string>)[key] ?? "#000000"}
                        onChange={(v) => setSlot(key, v)}
                      />
                    </div>
                  ))}
                </div>
              </SettingRow>
              <SettingRow
                stack
                label="Save current colors as a theme"
                hint="Bakes the current theme plus every override into a new entry in the theme list, then clears the overrides."
              >
                <div className="form-inline">
                  <input
                    {...noAutoAssist}
                    value={themeName}
                    placeholder="Theme name"
                    style={{ flex: 1 }}
                    onChange={(e) => setThemeName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && saveAsTheme()}
                  />
                  <button className="btn primary" disabled={!themeName.trim()} onClick={saveAsTheme}>
                    Save theme
                  </button>
                </div>
              </SettingRow>
            </>
          )}
        </SettingsGroup>
      )}
    </>
  );
}

function BackupPage() {
  const ui = useSettingsStore((s) => s.ui);
  const setUi = useSettingsStore((s) => s.setUi);
  const [ioMsg, setIoMsg] = useState("");
  const [pendingImport, setPendingImport] = useState<{
    bundle: ParsedBackup;
    preview: BackupPreview;
  } | null>(null);
  const [version, setVersion] = useState("");
  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState<CheckResult | null>(null);
  const [progress, setProgress] = useState<InstallProgress | null>(null);
  const [installState, setInstallState] = useState<"idle" | "working" | "done">("idle");
  const [updateError, setUpdateError] = useState("");

  useEffect(() => {
    currentVersion().then(setVersion).catch(() => setVersion(""));
  }, []);

  const doCheck = async () => {
    setChecking(true);
    setUpdateError("");
    setProgress(null);
    setInstallState("idle");
    setCheck(await checkForUpdate());
    setChecking(false);
  };

  const doInstall = async () => {
    if (check?.kind !== "available") return;
    setInstallState("working");
    setUpdateError("");
    try {
      await backupAndInstall(check.update, setProgress);
      setInstallState("done");
    } catch (e) {
      // Covers the backup failing too, in which case nothing was installed.
      setUpdateError(String(e));
      setInstallState("idle");
    }
  };

  const doExport = async () => {
    try {
      const json = await exportAll();
      const path = await saveFileDialog({
        defaultPath: "kelyfos-backup.json",
        filters: [{ name: "Backup", extensions: ["json"] }],
      });
      if (path) {
        await writeTextFile(path, json);
        setIoMsg("Exported.");
      }
    } catch (e) {
      setIoMsg(String(e));
    }
  };

  // Nothing is imported straight from the file picker: the file is parsed,
  // shown in ImportPreviewDialog, and only imported from there.
  const doImport = async () => {
    const path = await openFileDialog({
      multiple: false,
      filters: [{ name: "Backup", extensions: ["json"] }],
    });
    if (typeof path !== "string") return;
    try {
      const bundle = parseBackup(await readTextFile(path));
      setPendingImport({ bundle, preview: previewBackup(bundle) });
      setIoMsg("");
    } catch (e) {
      setIoMsg(String(e));
    }
  };

  const runImport = async (bundle: ParsedBackup) => {
    await importAll(bundle);
    await Promise.all([
      useSettingsStore.getState().load(),
      useConnectionsStore.getState().load(),
      // Presets were left out, so imported ones only appeared after a restart.
      usePresetsStore.getState().load(),
      useWorkspacesStore.getState().load(),
    ]);
    setIoMsg("Imported.");
  };

  return (
    <>
      <SettingsGroup title="Backup">
        <SettingRow
          label="Export or import"
          hint={ioMsg || "Hosts, spaces, snippets, presets and settings, as one JSON file. An import is shown to you before anything changes."}
        >
          <div className="form-inline">
            <button className="btn" onClick={doExport}>Export…</button>
            <button className="btn" onClick={doImport}>Import…</button>
          </div>
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup title="Updates">
        <SettingRow
          label={`Version ${version || "…"}`}
          hint={
            check?.kind === "up-to-date"
              ? "You are on the latest version."
              : check?.kind === "failed"
                ? `Could not check for updates: ${check.error}`
                : "Updates are signed and checked before they install."
          }
        >
          <button className="btn" onClick={doCheck} disabled={checking || installState === "working"}>
            {checking ? "Checking…" : "Check for updates"}
          </button>
        </SettingRow>

        {check?.kind === "available" && (
          <SettingRow stack label={`Version ${check.update.version} is available`} hint={check.update.body || undefined}>
            <div className="form-inline">
              {installState === "idle" && (
                <button className="btn primary" onClick={doInstall}>
                  Install
                </button>
              )}
              {installState === "working" && (
                <span className="hint">
                  {progress
                    ? progress.total
                      ? `Downloading… ${formatBytes(progress.downloaded)} of ${formatBytes(progress.total)}`
                      : `Downloading… ${formatBytes(progress.downloaded)}`
                    : "Backing up database…"}
                </span>
              )}
              {installState === "done" && (
                <>
                  <span className="hint">Installed.</span>
                  <button className="btn primary" onClick={restartToInstall}>
                    Restart to install
                  </button>
                </>
              )}
            </div>
            {updateError && <span className="hint bad">Update stopped: {updateError}</span>}
          </SettingRow>
        )}

        <SettingRow
          label="Check for updates on startup"
          hint="Off by default: a check is a network call you did not ask for."
        >
          <Switch
            on={ui.checkUpdatesOnStartup ?? false}
            label="Check for updates on startup"
            onChange={(on) => setUi({ checkUpdatesOnStartup: on })}
          />
        </SettingRow>
      </SettingsGroup>

      {pendingImport && (
        <ImportPreviewDialog
          preview={pendingImport.preview}
          onConfirm={() => runImport(pendingImport.bundle)}
          onClose={() => setPendingImport(null)}
        />
      )}
    </>
  );
}
