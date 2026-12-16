/**
 * Saved hosts written out for another machine or another app, in three
 * shapes. What each can carry differs, and the export dialog says so:
 *
 * - A Kelyfos hosts file: the hosts as Kelyfos keeps them, key paths, port
 *   forwards, jump hosts and startup commands included. It is a backup file
 *   (lib/backup) holding only hosts, so Settings → Import reads it too; the
 *   hosts menu's import (HostImportDialog) previews it first.
 * - An OpenSSH config: one `Host` block per host, readable by ssh itself and
 *   by every client that imports one (Termius among them).
 * - CSV: the columns this app's own CSV import and Termius's recognise.
 *
 * Passwords are never in any of them. Kelyfos keeps a password only in the
 * system keychain, per host, and it does not leave there.
 */

import type { Connection, PortForward } from "./types";

export type ExportFormat = "kelyfos" | "ssh-config" | "csv";

export const EXPORT_FORMATS: { value: ExportFormat; label: string; extension: string; filter: string }[] = [
  { value: "kelyfos", label: "Kelyfos hosts file (.json)", extension: "json", filter: "Kelyfos hosts" },
  { value: "ssh-config", label: "OpenSSH config", extension: "config", filter: "ssh config" },
  { value: "csv", label: "CSV (Termius and others)", extension: "csv", filter: "CSV" },
];

/** What each format leaves behind, said in the dialog before saving. */
export const FORMAT_NOTES: Record<ExportFormat, string> = {
  kelyfos:
    "Everything Kelyfos keeps about each host: address, key file, jump host, port forwards, folder, tags and startup commands. Import it with Hosts → ⋯ → Import from a Kelyfos hosts file.",
  "ssh-config":
    "Address, user, port, key file, jump host and port forwards, as ssh reads them. Folders and tags become comments, and startup commands, which ssh has no setting for, are listed as comments.",
  csv: "Name, address, port, user, folder and tags. Key files, jump hosts, port forwards and startup commands have no column.",
};

/**
 * The hosts chosen, plus every host they reach through (jump hosts, and
 * theirs), so the file works on its own. `added` are the ones the user did not
 * pick, to say so.
 */
export function withJumpHosts(chosen: Connection[], all: Connection[]) {
  const byId = new Map(all.map((c) => [c.id, c]));
  const out = new Map(chosen.map((c) => [c.id, c]));
  const added: Connection[] = [];
  for (const c of chosen) {
    let jump = c.jumpHostId ? byId.get(c.jumpHostId) : undefined;
    // A chain that loops back on itself is cut where it repeats.
    const seen = new Set([c.id]);
    while (jump && !seen.has(jump.id)) {
      seen.add(jump.id);
      if (!out.has(jump.id)) {
        out.set(jump.id, jump);
        added.push(jump);
      }
      jump = jump.jumpHostId ? byId.get(jump.jumpHostId) : undefined;
    }
  }
  return { hosts: [...out.values()], added };
}

// ---------- Kelyfos hosts file ----------

/**
 * A backup bundle with only `connections`. Ids stay as they are: they are
 * what the jump host references point at, and an import maps them to the
 * ids the hosts get there.
 */
export function toKelyfosFile(hosts: Connection[], now = new Date()) {
  return JSON.stringify(
    { type: "kelyfos-backup", version: 1, exportedAt: now.toISOString(), settings: {}, connections: hosts },
    null,
    2
  );
}

// ---------- OpenSSH config ----------

/**
 * A Host alias from a host's name: what the user types after `ssh`. A Host
 * line is whitespace-separated patterns in which * ? ! and , mean something,
 * and a shell gives meaning to most other punctuation, so only letters,
 * digits, dot, underscore and dash are kept, the rest becoming one dash. No
 * leading dash, which ssh would read as an option.
 */
function aliasOf(c: Connection) {
  const clean = (s: string) =>
    s
      .trim()
      .replace(/[^\p{L}\p{N}._-]+/gu, "-")
      .replace(/^-+|-+$/g, "");
  return clean(c.name) || clean(c.host) || "host";
}

/**
 * One value on a config line. Paths get forward slashes, which OpenSSH reads
 * on Windows too, because a backslash is an escape to newer versions and a
 * plain character to older ones; anything with a space or quote is quoted.
 */
function configValue(v: string, isPath = false) {
  const s = isPath && /\\/.test(v) ? v.replace(/\\/g, "/") : v;
  return /[\s"#]/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s;
}

/** A forward's target, bracketed when it is an IPv6 address, as ssh_args does. */
const target = (f: PortForward) =>
  `${f.targetHost.includes(":") ? `[${f.targetHost}]` : f.targetHost}:${f.targetPort}`;

/** One hop of a ProxyJump spelled out, for a jump host that is not in the file. */
const hopSpec = (c: Connection) =>
  `${c.username}@${c.host.includes(":") ? `[${c.host}]` : c.host}${c.port !== 22 ? `:${c.port}` : ""}`;

/** A comment line, kept to one line whatever the text holds. */
const comment = (s: string) => `# ${s.replace(/[\r\n]+/g, " ")}`;

/**
 * An address with no dot or colon is most likely an alias from an ssh config
 * (Import from ssh config saves hosts that way, and Kelyfos then runs
 * `ssh user@alias`). Such a host is written under that alias with no
 * HostName: a HostName equal to the alias, in a file Included at the top of
 * ~/.ssh/config, would win over the user's own HostName for it, since ssh
 * takes the first value it reads.
 */
const isBareName = (host: string) => /^[\p{L}\p{N}_-]+$/u.test(host);

export function toSshConfig(hosts: Connection[], all: Connection[], now = new Date()) {
  // Unique aliases, in the order given: a second "web" becomes "web-2".
  const aliases = new Map<string, string>();
  const used = new Set<string>();
  for (const c of hosts) {
    const base = isBareName(c.host) ? c.host : aliasOf(c);
    let alias = base;
    for (let n = 2; used.has(alias.toLowerCase()); n++) alias = `${base}-${n}`;
    used.add(alias.toLowerCase());
    aliases.set(c.id, alias);
  }
  const byId = new Map(all.map((c) => [c.id, c]));

  const lines = [
    comment(`Hosts exported from Kelyfos on ${now.toISOString().slice(0, 10)}.`),
    comment("Passwords are not included. Each Host below is the name to type after ssh."),
    comment("A host saved by its alias from an ssh config is written under that alias, with"),
    comment("no HostName, so your own config still says where it goes."),
  ];
  for (const c of hosts) {
    lines.push("");
    const about = [c.name !== aliases.get(c.id) ? c.name : "", c.folder && `folder: ${c.folder}`, c.tags.length ? `tags: ${c.tags.join(", ")}` : ""]
      .filter(Boolean)
      .join(" · ");
    if (about) lines.push(comment(about));
    if (c.description) lines.push(comment(c.description));
    for (const t of c.startupTasks) {
      if (t.type === "command") lines.push(comment(`Kelyfos startup command: ${t.value}`));
    }
    const alias = aliases.get(c.id)!;
    lines.push(`Host ${alias}`);
    // Already the name ssh connects to: a HostName would only override an
    // ssh config that resolves it (see isBareName).
    if (alias.toLowerCase() !== c.host.toLowerCase()) lines.push(`    HostName ${configValue(c.host)}`);
    lines.push(`    User ${configValue(c.username)}`);
    if (c.port !== 22) lines.push(`    Port ${c.port}`);
    if (c.authMethod === "key" && c.keyPath) lines.push(`    IdentityFile ${configValue(c.keyPath, true)}`);
    const jump = c.jumpHostId ? byId.get(c.jumpHostId) : undefined;
    if (jump) lines.push(`    ProxyJump ${aliases.get(jump.id) ?? hopSpec(jump)}`);
    for (const f of c.forwards) {
      if (f.kind === "local") lines.push(`    LocalForward ${f.listenPort} ${target(f)}`);
      else if (f.kind === "remote") lines.push(`    RemoteForward ${f.listenPort} ${target(f)}`);
      else lines.push(`    DynamicForward ${f.listenPort}`);
    }
  }
  return lines.join("\n") + "\n";
}

// ---------- CSV ----------

/**
 * One CSV cell. A cell a spreadsheet would run as a formula (= + - @, or a
 * tab or return first) gets a leading apostrophe, the usual guard, which this
 * app's CSV import takes off again (lib/hostImport).
 */
export function csvCell(v: string) {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Termius's own column names, which this app's CSV import also reads. */
const CSV_HEADER = ["Label", "Groups", "Tags", "Hostname/IP", "Protocol", "Port", "Username"];

export function toCsv(hosts: Connection[]) {
  const rows = [CSV_HEADER, ...hosts.map((c) => [c.name, c.folder, c.tags.join(","), c.host, "ssh", String(c.port), c.username])];
  // A byte-order mark, so Excel reads it as UTF-8; the import skips it.
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
