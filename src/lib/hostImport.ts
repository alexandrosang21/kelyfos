/**
 * Hosts from other apps, as rows to preview before anything is saved: PuTTY's
 * saved sessions (read by modules/putty) and CSV files (Termius and most
 * other clients can produce one).
 *
 * Termius does not publish its CSV columns, so columns are recognised by name
 * rather than position, from the names such files use. The preview says which
 * columns were understood. Passwords are never imported, even when a file has
 * them: Kelyfos keeps passwords only in the system keychain, per host, saved
 * by the user (Edit host).
 *
 * Also a Kelyfos hosts file (lib/hostExport), which carries everything,
 * startup commands included: those are typed into the server each time the
 * host connects, so the preview lists every one of them.
 */

import { parseBackup } from "./backup";
import { forwardLabel } from "./hosts";
import type { Connection } from "./types";

export interface ImportCandidate {
  key: string;
  name: string;
  host: string;
  port: number;
  username: string | null;
  folder: string;
  tags: string[];
  /** An OpenSSH key file to use; .ppk files are not (see note). */
  keyPath: string | null;
  /** Something the user should know about this row. */
  note: string | null;
  /**
   * The host as a Kelyfos hosts file holds it (fromKelyfosFile), saved with
   * everything it carries. Its id and jump host id are the other computer's:
   * an import maps them to the hosts they become here.
   */
  full?: Connection;
}

/** RFC 4180-ish: quoted fields, doubled quotes, commas and newlines in quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += c;
      }
      continue;
    }
    if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim()));
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Header names each field is recognised by, compared without case or punctuation. */
const COLUMNS: Record<string, string[]> = {
  name: ["label", "name", "alias", "title", "displayname", "sessionname"],
  host: ["hostnameip", "hostname", "host", "address", "ip", "ipaddress", "server", "hostip"],
  port: ["port", "sshport"],
  username: ["username", "user", "login", "sshusername"],
  folder: ["group", "groups", "folder", "parentgroup", "path", "directory"],
  tags: ["tags", "tag"],
  protocol: ["protocol", "type"],
  password: ["password", "pass", "sshpassword"],
};

export interface CsvImport {
  candidates: ImportCandidate[];
  /** Field → the header it was read from. */
  understood: Record<string, string>;
  /** Rows skipped for not being ssh, or having no address. */
  skipped: number;
  hadPasswords: boolean;
}

export function fromCsv(text: string): CsvImport | { error: string } {
  const rows = parseCsv(text);
  if (rows.length < 2) return { error: "The file has no rows below its header." };
  const header = rows[0].map(norm);
  const index: Record<string, number> = {};
  const understood: Record<string, string> = {};
  for (const [field, names] of Object.entries(COLUMNS)) {
    // First by the preferred order of names, so "Hostname/IP" wins over "Host".
    for (const n of names) {
      const i = header.indexOf(n);
      if (i >= 0 && !Object.values(index).includes(i)) {
        index[field] = i;
        understood[field] = rows[0][i].trim();
        break;
      }
    }
  }
  if (index.host === undefined) {
    return {
      error: `No column for the address was found. The header row reads: ${rows[0].join(", ")}. Name it Hostname, Host or IP.`,
    };
  }
  // An apostrophe before = + - @ is the spreadsheet formula guard (our own
  // export writes it, see csvCell), not part of the value.
  const cell = (r: string[], f: string) =>
    (index[f] !== undefined ? (r[index[f]] ?? "").trim() : "").replace(/^'(?=[=+\-@])/, "");
  let skipped = 0;
  let hadPasswords = false;
  const candidates: ImportCandidate[] = [];
  rows.slice(1).forEach((r, i) => {
    const protocol = cell(r, "protocol").toLowerCase();
    let host = cell(r, "host");
    if (!host || (protocol && protocol !== "ssh")) {
      skipped++;
      return;
    }
    if (cell(r, "password")) hadPasswords = true;
    let username = cell(r, "username") || null;
    // user@host in the address column.
    const at = host.lastIndexOf("@");
    if (at > 0) {
      username = username ?? host.slice(0, at);
      host = host.slice(at + 1);
    }
    const port = Number(cell(r, "port")) || 22;
    candidates.push({
      key: `csv-${i}`,
      name: cell(r, "name") || host,
      host,
      port: port > 0 && port < 65536 ? port : 22,
      username,
      folder: cell(r, "folder"),
      tags: cell(r, "tags")
        .split(/[;,|]/)
        .map((t) => t.trim())
        .filter(Boolean),
      keyPath: null,
      note: null,
    });
  });
  return { candidates, understood, skipped, hadPasswords };
}

/**
 * The hosts in a Kelyfos hosts file, or in a full Kelyfos backup (only its
 * hosts are taken here; Settings → Import restores the rest). Each row says
 * what it would bring besides an address: its jump host, the ports it opens
 * and, verbatim, the commands it types on connecting.
 */
export function fromKelyfosFile(text: string): { candidates: ImportCandidate[] } | { error: string } {
  let hosts: Connection[];
  try {
    hosts = parseBackup(text).connections ?? [];
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  if (!Array.isArray(hosts) || hosts.length === 0) return { error: "The file has no hosts in it." };
  const byId = new Map(hosts.map((c) => [c.id, c]));
  const candidates = hosts
    .filter((c) => c && typeof c.host === "string" && c.host)
    .map((c, i) => {
      const jump = c.jumpHostId ? byId.get(c.jumpHostId) : undefined;
      const notes = [
        jump ? `Connects through ${jump.name || jump.host}.` : "",
        c.jumpHostId && !jump ? "Its jump host is not in the file, so it will connect directly." : "",
        (c.forwards ?? []).length ? `Opens ports when it connects: ${(c.forwards ?? []).map(forwardLabel).join(", ")}.` : "",
      ].filter(Boolean);
      return {
        key: `kelyfos-${i}`,
        name: c.name || c.host,
        host: c.host,
        port: Number(c.port) || 22,
        username: c.username || null,
        folder: c.folder ?? "",
        tags: Array.isArray(c.tags) ? c.tags : [],
        keyPath: c.authMethod === "key" ? c.keyPath ?? null : null,
        note: notes.join(" ") || null,
        full: c,
      };
    });
  return { candidates };
}

/** The commands a host from a file types when it connects, for the preview. */
export const startupCommands = (c: ImportCandidate) =>
  (c.full?.startupTasks ?? []).flatMap((t) => (t.type === "command" ? [t.value] : []));

export interface PuttySession {
  name: string;
  host: string;
  port: number;
  username: string | null;
  keyFile: string | null;
}

export function fromPutty(sessions: PuttySession[]): ImportCandidate[] {
  return sessions.map((s, i) => {
    const ppk = s.keyFile?.toLowerCase().endsWith(".ppk") ?? false;
    return {
      key: `putty-${i}`,
      name: s.name,
      host: s.host,
      port: s.port,
      username: s.username,
      folder: "",
      tags: [],
      keyPath: s.keyFile && !ppk ? s.keyFile : null,
      note: ppk
        ? "Its key is in PuTTY's .ppk format, which OpenSSH cannot read. In PuTTYgen, load it and use Conversions → Export OpenSSH key, then set that file on the host."
        : null,
    };
  });
}
