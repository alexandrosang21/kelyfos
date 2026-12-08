import { useCallback, useEffect, useState } from "react";
import { ipc } from "../../lib/ipc";
import { STAT_GROUPS, STAT_PILLS } from "../../lib/statsPills";
import type { ClaudeHealth, ClaudeTestResult } from "../../lib/types";
import { useAgentsStore } from "../../stores/agents";
import { useSettingsStore } from "../../stores/settings";
import { SettingRow, SettingsGroup, StatusText, Switch } from "../settings/parts";
import { CheckIcon, CrossIcon } from "../common/icons";

/** The hook transport differs enough per platform to be worth saying out loud. */
const isWindows = navigator.platform.toLowerCase().includes("win");

/**
 * Opt-in bridge to Claude Code, and the diagnostics for it.
 *
 * Connecting writes hooks into ~/.claude/settings.json — a file this app does
 * not own — so it happens on a button press, never on a launch, and the screen
 * says what it will do before it does it. Everything here is inert on a machine
 * without Claude Code; the terminal behaves identically either way.
 */
export function ClaudePanel() {
  const [health, setHealth] = useState<ClaudeHealth | null>(null);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<ClaudeTestResult | null>(null);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const h = await ipc.claudeHealth();
      setHealth(h);
      // The agents list words its groups by this; see hooksConnected.
      useAgentsStore.getState().setHooksConnected(h.connected);
    } catch (e) {
      setError(String(e));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Sends a real hook through the real script, rather than re-reading the same
  // four facts and appearing to do nothing.
  const doTest = async () => {
    setTesting(true);
    setTest(null);
    try {
      setTest(await ipc.claudeTest());
    } catch (e) {
      setTest({ ok: false, message: String(e) });
    }
    await refresh();
    setTesting(false);
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(String(e));
    }
    await refresh();
    setBusy(false);
  };

  if (!health) {
    return (
      <SettingsGroup title="Claude Code">
        <SettingRow label="Checking…" hint="Looking for Claude Code on this computer." />
      </SettingsGroup>
    );
  }

  if (!health.installed) {
    return (
      <SettingsGroup title="Claude Code">
        <SettingRow
          label="Not found on this computer"
          hint="Kelyfos works exactly the same without it. This page only adds status for terminals that are running it."
        >
          <StatusText tone="muted">Not installed</StatusText>
        </SettingRow>
      </SettingsGroup>
    );
  }

  return (
    <>
      <SettingsGroup title="Claude Code">
        <SettingRow
          label="Detected"
          hint={`${health.version ? `Version ${health.version}. ` : ""}Terminals running Claude are marked automatically; connecting below adds the working and waiting-for-you states.`}
        >
          <StatusText tone="good">Installed</StatusText>
        </SettingRow>

        {/* Claude follows this app's terminal palette only when it draws with
            ANSI colors. Its stock dark-ansi theme does, but overloads ANSI white
            (dim text and block backgrounds share the slot), so Kelyfos offers a
            custom theme file that keeps text on the 16 slots and moves the
            backgrounds to fixed greys. Installing writes one file the user was
            told about; *selecting* it stays theirs — settings.json's theme key
            is never written, /theme inside Claude is one command away. */}
        <ClaudeThemeRow health={health} busy={busy} run={run} />
      </SettingsGroup>

      <SettingsGroup title="Working and waiting states">
        {!health.connected && (
          <SettingRow
            stack
            label="Connect to Claude"
            hint="Adds the working and waiting-for-you states to what is detected already."
          >
            {/* Stated before the write, not after: this touches a file the user
                owns, and a reasonable person assumes the worst if not told. */}
            <ul className="consent-list">
              <li>
                Adds Kelyfos hooks to <code>{health.settingsPath ?? "~/.claude/settings.json"}</code>.
                Your existing settings and any other tool's hooks are left alone,
                and the file is backed up first.
              </li>
              <li>
                Installs a small script at <code>{health.shimPath ?? "the Kelyfos data folder"}</code>{" "}
                that forwards events to this app.
              </li>
              <li>
                Sends Kelyfos the event name, session id and working directory,
                never the contents of your conversations.
              </li>
              {isWindows && (
                // Consent-relevant, not trivia: this is a cost the user pays on
                // every tool call for the rest of the session, and they are
                // agreeing to it now. macOS runs a /bin/sh script instead, which
                // starts in single-digit milliseconds and is not worth a line.
                <li>
                  On Windows each event runs a short PowerShell script, which adds
                  roughly 0.2s to every one of Claude's tool calls. Disconnect if
                  you would rather have the speed than the working and
                  waiting-for-you states.
                </li>
              )}
              <li>Disconnect undoes all of it, including the script.</li>
            </ul>
            <div className="form-inline">
              <button
                className="btn primary"
                disabled={busy}
                onClick={() => run(ipc.claudeConnect)}
              >
                {busy ? "Connecting…" : "Connect to Claude"}
              </button>
            </div>
            {health.partial && (
              <span className="hint">
                Some Kelyfos hooks are present but not all, usually a hand-edited
                settings.json. Connecting again repairs it.
              </span>
            )}
          </SettingRow>
        )}

        {health.connected && (
          <SettingRow stack label="Connected" hint="Each link of the bridge, checked separately.">
            {/* Every link reported separately: a break anywhere in the chain
                otherwise looks exactly like "Claude is idle", and neither the
                user nor a bug report can tell which hop failed. */}
            <div className="health-list">
              <HealthRow ok label="Claude Code installed" />
              <HealthRow ok={health.connected} label="Hooks installed" />
              <HealthRow ok={health.shimInstalled} label="Helper script present" />
              <HealthRow ok={health.socketListening} label="Kelyfos listening" />
              {/* The ticks only say each piece exists. Whether Claude has ever
                  actually reported anything is the part that tells you the
                  bridge works, and it is invisible without this line. */}
              <HealthRow
                ok={health.lastEventAt !== null}
                label={
                  health.lastEventAt
                    ? `Last event ${new Date(health.lastEventAt).toLocaleTimeString()}`
                    : "No events received yet. Start Claude in a terminal."
                }
              />
            </div>
            <div className="form-inline">
              <button className="btn" disabled={busy} onClick={doTest}>
                {testing ? "Testing…" : "Test connection"}
              </button>
              <button
                className="btn ghost"
                disabled={busy}
                onClick={() => run(ipc.claudeDisconnect)}
              >
                Disconnect
              </button>
            </div>
            {test && (
              <span className={`hint with-icon ${test.ok ? "good" : "bad"}`}>
                {test.ok ? <CheckIcon size={13} /> : <CrossIcon size={13} />}
                {test.message}
              </span>
            )}
          </SettingRow>
        )}

        {error && (
          <SettingRow>
            <span className="hint bad">{error}</span>
          </SettingRow>
        )}
      </SettingsGroup>

      <AgentsMcpRow />
    </>
  );
}

/**
 * Agents talk to each other: Kelyfos as an MCP server in Claude Code.
 *
 * Separate from the hooks above because it changes something else: Claude
 * Code's list of MCP servers, through its own `claude mcp add`. So it has its
 * own button and says what it adds before adding it. Without a team nothing
 * changes for an agent: the tools answer that it has no teammates.
 */
function AgentsMcpRow() {
  const [connected, setConnected] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    ipc.mcpStatus().then(setConnected, () => setConnected(false));
  }, []);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(String(e));
    }
    setConnected(await ipc.mcpStatus().catch(() => false));
    setBusy(false);
  };

  if (connected === null) return null;

  return (
    <SettingsGroup title="Agents talk to each other">
      {connected ? (
        <SettingRow
          label="Connected"
          hint="Agents in the same team can list each other and send each other messages, which show in the team's timeline. Takes effect in Claude sessions started from now on."
        >
          <button className="btn ghost" disabled={busy} onClick={() => run(ipc.mcpDisconnect)}>
            {busy ? "Disconnecting…" : "Disconnect"}
          </button>
        </SettingRow>
      ) : (
        <SettingRow
          stack
          label="Add the kelyfos-agents MCP server"
          hint="Agents in one team can list each other and send each other messages."
        >
          <ul className="consent-list">
            <li>
              Adds an MCP server named <code>kelyfos-agents</code> to Claude Code's
              user config (<code>~/.claude.json</code>), with <code>claude mcp add</code>. It is
              this app, started with <code className="nowrap">--mcp</code>.
            </li>
            <li>
              Each Claude gets two tools: <code>list_agents</code> and{" "}
              <code>send_message</code>. They reach only agents in a team with it,
              and at most 20 messages a minute.
            </li>
            <li>
              A message is typed into the other agent's prompt only when it is
              idle, and marked as coming from another agent, not from you.
            </li>
            <li>Disconnect removes the server again.</li>
          </ul>
          <div className="form-inline">
            <button className="btn" disabled={busy} onClick={() => run(ipc.mcpConnect)}>
              {busy ? "Connecting…" : "Connect"}
            </button>
          </div>
        </SettingRow>
      )}
      {error && (
        <SettingRow>
          <span className="hint bad">{error}</span>
        </SettingRow>
      )}
    </SettingsGroup>
  );
}

/** What Claude selects the installed file as: "custom:" + the file stem. */
const KELYFOS_THEME = "custom:kelyfos-theme";

function ClaudeThemeRow({
  health,
  busy,
  run,
}: {
  health: ClaudeHealth;
  busy: boolean;
  run: (action: () => Promise<void>) => Promise<void>;
}) {
  const selected = health.theme === KELYFOS_THEME;

  if (health.themeInstalled && selected) {
    return (
      <SettingRow
        label="Theme"
        hint="Claude is using the Kelyfos theme, so its colors follow this app's terminal palette."
      >
        <button className="btn ghost" disabled={busy} onClick={() => run(ipc.claudeThemeRemove)}>
          Remove theme file
        </button>
      </SettingRow>
    );
  }

  if (health.themeInstalled) {
    return (
      <SettingRow
        label="Theme"
        hint={
          <>
            The Kelyfos theme is installed but Claude is set to "{health.theme ?? "default"}".
            Run <code>/theme</code> inside Claude and pick <em>kelyfos-theme</em> to make it
            follow this app's terminal palette.
          </>
        }
      >
        <button className="btn ghost" disabled={busy} onClick={() => run(ipc.claudeThemeRemove)}>
          Remove theme file
        </button>
      </SettingRow>
    );
  }

  return (
    <SettingRow
      label="Theme"
      hint={
        <>
          Claude is set to "{health.theme ?? "default"}", which does not follow this app's
          terminal palette. Installing writes one file,{" "}
          <code>~/.claude/themes/kelyfos-theme.json</code>. Nothing else is touched, and
          Claude's theme setting stays yours.
          {/* Even when the file is merely stale rather than absent, the same
              button is the fix: installing overwrites with the current one. */}
        </>
      }
    >
      <button className="btn" disabled={busy} onClick={() => run(ipc.claudeThemeInstall)}>
        Install theme
      </button>
    </SettingRow>
  );
}

/**
 * The status bar under each terminal: whether to show it, and which facts it
 * may show. The list is the pill catalogue itself, grouped, so a fact can never
 * be renderable but absent from this picker. Lives on the Terminal page: the
 * bar carries the place and the git branch, which matter on a machine that
 * has never run Claude.
 */
export function StatusBarSettings() {
  const statsBar = useSettingsStore((s) => s.ui.statsBar);
  const statsPills = useSettingsStore((s) => s.ui.statsPills);
  const setUi = useSettingsStore((s) => s.setUi);

  const toggle = (key: string) =>
    setUi({
      statsPills: statsPills.includes(key)
        ? statsPills.filter((k) => k !== key)
        : [...statsPills, key],
    });

  return (
    <SettingsGroup title="Status bar">
      <SettingRow
        label="Show a status bar under each terminal"
        hint="A fact only appears when it has something to report."
      >
        <Switch on={statsBar} onChange={(on) => setUi({ statsBar: on })} label="Status bar" />
      </SettingRow>

      {statsBar && (
        <SettingRow stack>
          <div className="pill-picker-head">
            <span className="hint">
              {statsPills.length} of {STAT_PILLS.length} shown
            </span>
            <button
              className="btn ghost small"
              onClick={() => setUi({ statsPills: STAT_PILLS.map((p) => p.key) })}
            >
              All
            </button>
            <button className="btn ghost small" onClick={() => setUi({ statsPills: [] })}>
              None
            </button>
          </div>
          {STAT_GROUPS.map((g) => (
            <div className="pill-group" key={g.id}>
              <h4>{g.label}</h4>
              <div className="pill-options">
                {STAT_PILLS.filter((p) => p.group === g.id).map((p) => (
                  <label key={p.key} className="pill-option" title={p.description}>
                    <input
                      type="checkbox"
                      checked={statsPills.includes(p.key)}
                      onChange={() => toggle(p.key)}
                    />
                    <span>
                      <span className="pill-option-label">{p.label}</span>
                      <span className="pill-option-desc">{p.description}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </SettingRow>
      )}
    </SettingsGroup>
  );
}

function HealthRow({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className="health-row">
      <span className={`health-mark${ok ? " ok" : ""}`}>{ok ? <CheckIcon size={13} /> : <CrossIcon size={13} />}</span>
      <span>{label}</span>
    </div>
  );
}
