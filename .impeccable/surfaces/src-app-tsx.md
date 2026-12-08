---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/styles/global.css","src/components"]
---

# Desktop app shell (Operate)

Scope: the whole app UI in `src/` (shell, sidebar, tabs, dialogs, Settings, Files). Mode: Operate.
Audience and job: developers who keep this open all day beside an editor, switching between local
projects with Claude Code agents and SSH hosts. Constraints: one designed UI (themes recolour only
the terminal), accent stays user-adjustable, status colours keep their meaning (amber waiting,
violet working, green idle, red error), Windows first, nothing loaded from elsewhere.
Decided with the user (2026-12-08): icon rail for Spaces, Hosts, Snippets; Settings as a page
from the rail; facts as a minimal status bar under each terminal (place, branch, Claude session by
default, the rest opt-in); Teams only once one exists; a Claude mark instead of the tab pill.
Approved prototype: `.impeccable/mocks/app-transit.html`.

## Direction contract

THESIS: The app reads like a transit system's signage: black sign bands name where you are, and
every agent is a station on one line, so what waits for you is legible from across the room. It
refuses the near-black, violet-glow terminal default.

OWN-WORLD: Black sign band #111213 for rail, title bar, panel headers and tab strip; platform
greys #1a1c1e / #232629 / #2d3034 for lists and controls; ground #0f1011 under terminals; signage
white #f4f4f1 text, grey #a0a3a7 secondary. Line bullets: round, solid, black letter. Primary
action is a white sign plate with black text. Accent #4a86e8 only for focus, switches, selection.

STORY: The user sees which space or host they are in, which agents need them, and gets there in
one click; settings are a page, not a dialog.

FIRST VIEWPORT: 56px rail (white disc marks the current place), 272px list panel headed by a
sign band, flat tabs on the band with the active tab merged into the terminal ground, a 28px
status bar under the terminal.

FORM: impeccable's pick (position 1 of the re-roll list), transit signage after the Unimark NYC
standards; signature move: agents drawn as one line with status stations, waiting ones ringed.
seed:60387fb0cb4e85f8. Motion: 120-280ms state transitions only, white disc slides between rail
items, panels and pages fade up 6px, menus and dialogs scale in from 0.98; off under reduced motion.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
