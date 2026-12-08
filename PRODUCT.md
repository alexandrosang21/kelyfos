# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, weighted equally (confirmed 2026-12-04):

- Developers, DevOps engineers and sysadmins who live in SSH: they open
  terminals on several servers a day, move files to and from them, and want a
  free alternative to paid or account-bound clients such as Termius,
  MobaXterm or WinSCP.
- Developers who run several Claude Code sessions across several local
  projects at once and need to see, without hunting through tabs, which agent
  is waiting for them, which is working and which is done.

Many readers are both: the same person who has three repos open with agents in
them also has a staging and a production server to look after.

## Product Purpose

Kelyfos is a free, open-source (MIT) desktop app that holds a developer's
terminals in one place: a space per local project with every Claude Code
session in view, and a hosts mode for SSH servers with terminals, snippets and
SFTP file transfer. Success for the landing page is a download from the latest
GitHub release by someone who understood, in the first screen, that it does
both halves and costs nothing.

## Positioning

- Free and MIT licensed, with no account, no server of its own and no
  telemetry. There is nothing to sign up for and no copy of anyone's hosts
  anywhere but their computer.
- It runs the user's own OpenSSH: `~/.ssh/config`, ssh-agent, keys and
  `known_hosts` work exactly as in any terminal. Kelyfos implements no SSH
  stack and never sees passwords or keys in transit. SFTP is OpenSSH's
  `ssh -s sftp` with Kelyfos speaking only the file protocol.
- Projects with their agents and servers with their files live in one app,
  one switch apart (Spaces | Hosts), instead of a terminal, an SSH client and
  an SFTP client side by side.
- Claude Code awareness: every session across every project listed by what it
  needs from you (waiting, working, idle), with optional hooks and an opt-in
  MCP bridge so agents in a team can message each other.

## Operating Context

- A desktop machine, usually Windows 10/11 today, with several repos open and
  SSH sessions to staging and production servers.
- Visitors arrive from GitHub (the repo links the page), from search, or from
  a link a colleague shared; they compare against the SSH client or terminal
  they already use.
- The page is published to GitHub Pages from `site/` in this repo
  (alexandrosang21.github.io/kelyfos). Downloads are GitHub releases.

## Capabilities and Constraints

Shipped (README.md, docs/ROADMAP.md, as of 0.3.1 and since):

- Spaces: one per project folder, tabs and split panes restored per space,
  the git branch beside each name, Changes (git status/diffs) and Files panels.
- Agents: every Claude Code session grouped Waiting / Working / Idle, with how
  long each has been in that state; messages to one or several agents, typed
  only when an agent is idle; pins; agent teams with a shared timeline;
  agents talking to each other over MCP (opt-in).
- Hosts mode: saved hosts in folders, import from `~/.ssh/config` and from
  PuTTY/CSV, jump hosts (`-J`), local/remote/SOCKS port forwarding, "make a
  key for me", saved passwords in the system keychain typed only at ssh's own
  prompt, broadcast typing to several tabs, per-host startup commands,
  presets, a known_hosts viewer.
- Snippets: saved commands pasted where you are or run on their target hosts,
  one tab per host, never typed into a password or host-key question.
- Files (SFTP): a tab with this computer on the left and the host on the
  right; drag, upload, download whole folders both ways with progress and
  cancel; nothing replaced without asking.
- Sync of hosts and snippets through a folder the user already syncs,
  encrypted with a passphrase. Mods (stylesheets and sandboxed scripts).
  Themes, variables, export/import, signed auto-updates (off until enabled).

Constraints:

- Releases are Windows 10 and 11 today; macOS builds exist in CI but are not
  published yet ("macOS later"). Do not claim macOS or Linux availability.
- The installer is not code-signed: Windows SmartScreen shows "More info, Run
  anyway". Update bundles are signature-verified.
- The site is plain static HTML/CSS with no build step, served from `site/`.
- **Nothing loaded from elsewhere** (confirmed 2026-12-04): no CDN fonts, no
  analytics, no third-party requests. Fonts and assets are self-hosted in
  `site/`. A page about an app that sends nothing anywhere should not either.

## Brand Commitments

- Name: Kelyfos (Greek κέλυφος, "shell"). Logo `site/assets/logo.png`
  (400x105) and icon `site/assets/icon.png` (128x128).
- No author or font credits on the site (decided 2026-12-07). The MIT
  copyright line stays in LICENSE, and README keeps its credit.
- Voice: plain, exact and declarative. Copy says what the app does and does
  not do ("Nothing you own is modified"), never hype. No em-dashes in
  user-facing text.
- Comparison with named tools is allowed as a comparison table against two or
  three well-known tools (confirmed 2026-12-04), using only real, verifiable
  facts, each checked against the competitor's own site at build time and
  dated on the page.

## Evidence on Hand

- App screenshots at 1440x860, with synthetic demo data (acme-web,
  billing-api, example.com hosts): `site/assets/spaces.png`,
  `site/assets/hosts.png`, `site/assets/snippets.png`, and Settings in
  `docs/images/settings.png`, all of the 0.5.0 look. No screenshot of the
  Files (SFTP) tab exists yet.
- Public repo, MIT license, PRIVACY.md and SECURITY.md, docs/ROADMAP.md.
- Absent, and not to be fabricated: download counts, GitHub star counts,
  testimonials, user or company logos, benchmarks, press.

## Product Principles

1. Local first, and the page practises it: nothing leaves the computer, and
   the landing page loads nothing from anywhere else.
2. OpenSSH does the connecting. Never imply a custom SSH or SFTP stack, and
   explain features in terms of the user's own ssh setup.
3. Show the app doing the job. Real screens and exact behaviours prove more
   than adjectives; claims are only ones the code supports today.
4. Two halves, one app. Projects with agents and servers with files get equal
   weight; neither is an afterthought of the other.
5. Free means free: no account, no tier, no trial. Say it once, plainly.
