---
version: 1
slug: "site-index-html"
primary_target: "site/index.html"
related_targets: []
---

# Landing page (site/index.html)

Scope: the public landing page on GitHub Pages. Mode: Persuade.
Audience: SSH/SFTP users wanting a free client, and developers running many
Claude Code sessions; equal weight. Action: Download for Windows (latest
GitHub release). Proof: real app screenshots (site/assets), an authored
illustration of the Files tab, a dated comparison table sourced from vendor
sites (2026-12-04). Constraints: nothing loaded from elsewhere; fonts
self-hosted; no fabricated counts or testimonials; no text over the shell
drawing (user, 2026-12-04); a nautilus shell mark as the logo (user).

BLOCKER (finish review, 2026-12-04): the Files (SFTP), sync, MCP and other post-0.3.1 features are on main
but not in a published release yet; the page should go live with the
release that ships them. pages.yml deploys site/** on every push to main, so the PR merges with that release, not before.

## Direction contract

THESIS: Kelyfos is Greek for shell: one casing for every terminal, project,
agent and server, and nothing leaves it. Refuses the category default of a
near-black page with a centred headline over a glowing screenshot.

OWN-WORLD: A cut nautilus seen as a specimen plate on deep-sea ink
(#0e1f2e). The shell is drawn in pale nacre line (#ece7f4) with rust tiger
stripes (#c4622f) on its outer whorl and faint mother-of-pearl in its
chambers. Specimen labels with hairline leader lines name the chambers.
Commissioner (a Greek designer's face, Latin and Greek) for everything but
code; one pearl-ground section where the page turns inside out. Status
colours are the app's: amber waiting, violet working, green idle.

STORY: The visitor learns it is a free shell for terminals, SSH and SFTP
that also keeps every Claude agent in view; believes it because they see
the real app, the files panes and a sourced comparison; downloads.

FIRST VIEWPORT: Left half on plain ink: the headline at display scale, the
lede with the Greek word, Download for Windows (pearl, primary) and GitHub,
then the licence and platform line. Right half: a large cut nautilus whose
four largest chambers are links (Spaces, Agents, Hosts, Files) named by
specimen labels on clear ground, never over the drawing. On load the shell
grows from its centre once. The logo is the same shell, small; its chambers
fill as the page is read.

FORM: Specimen-plate nautilus, own grounded list position 7 (assigned by the
roll on its second re-roll), seed:c06103abe013e558.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
