---
name: Kelyfos
description: The landing page's specimen-plate world, a cut nautilus in nacre line on deep-sea ink
colors:
  ink: "#0e1f2e"
  ink-2: "#12293c"
  ink-3: "#183449"
  line: "rgba(236, 231, 244, 0.12)"
  line-2: "rgba(236, 231, 244, 0.26)"
  nacre: "#ece7f4"
  nacre-2: "#c3bdd6"
  nacre-3: "#9a95b0"
  rust: "#c4622f"
  wait: "#e6a04a"
  work: "#9b86f0"
  idle: "#6cc59a"
  pearl-ground: "#e9e4f6"
  pearl-2: "#39445a"
  white: "#ffffff"
typography:
  display:
    fontFamily: "Commissioner, system-ui, Segoe UI, sans-serif"
    fontSize: "clamp(2.5rem, 4.4vw, 4.25rem)"
    fontWeight: 650
    lineHeight: 1.02
    letterSpacing: "-0.03em"
    fontVariation: "\"FLAR\" 60, \"VOLM\" 0"
  headline:
    fontFamily: "Commissioner, system-ui, Segoe UI, sans-serif"
    fontSize: "clamp(2rem, 3.5vw, 3.15rem)"
    fontWeight: 630
    lineHeight: 1.06
    letterSpacing: "-0.025em"
    fontVariation: "\"FLAR\" 60, \"VOLM\" 0"
  title:
    fontFamily: "Commissioner, system-ui, Segoe UI, sans-serif"
    fontSize: "1.2rem"
    fontWeight: 620
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  lede:
    fontFamily: "Commissioner, system-ui, Segoe UI, sans-serif"
    fontSize: "clamp(1.06rem, 1.35vw, 1.22rem)"
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: "Commissioner, system-ui, Segoe UI, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.6
    fontVariation: "\"FLAR\" 0, \"VOLM\" 0"
  label:
    fontFamily: "Commissioner, system-ui, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
  code:
    fontFamily: "ui-monospace, Cascadia Mono, SF Mono, Consolas, monospace"
    fontSize: "0.86em"
rounded:
  code: "5px"
  row: "6px"
  tab: "8px"
  callout: "10px"
  frame: "12px"
  table: "14px"
  pill: "999px"
spacing:
  gutter: "clamp(20px, 4vw, 40px)"
  container: "1200px"
  header: "72px"
  section: "clamp(72px, 7.5vw, 112px)"
  column-gap: "clamp(32px, 5vw, 72px)"
  block-gap: "clamp(40px, 5vw, 64px)"
components:
  button-primary:
    backgroundColor: "{colors.nacre}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "14px 24px"
  button-primary-hover:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.nacre}"
    rounded: "{rounded.pill}"
    padding: "14px 24px"
  button-small:
    rounded: "{rounded.pill}"
    padding: "9px 16px"
  nav-link:
    textColor: "{colors.nacre-2}"
  nav-link-hover:
    textColor: "{colors.nacre}"
  specimen-label:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.nacre}"
    rounded: "{rounded.callout}"
    padding: "6px 10px 8px"
  specimen-label-active:
    backgroundColor: "{colors.ink-3}"
  media-frame:
    backgroundColor: "{colors.ink-2}"
    rounded: "{rounded.frame}"
  code-inline:
    backgroundColor: "{colors.ink-3}"
    textColor: "{colors.nacre}"
    typography: "{typography.code}"
    rounded: "{rounded.code}"
    padding: "0.1em 0.4em"
---

# Design System: Kelyfos

This file records the system of the public landing page in `site/`. The desktop app in `src/` keeps its own, older styling in `src/styles/global.css`, driven by app themes; none of its tokens are recorded here, and none of these should be pushed into it without a separate decision.

## Overview

**Creative North Star: "The Specimen Plate"**

The page is a natural-history plate: a nautilus cut in half, drawn in pale nacre line on deep-sea ink, with rust tiger stripes on its outer whorl and faint mother-of-pearl in its chambers. Its chambers are named by specimen labels on hairline leader lines, the way a museum plate names its parts. Everything else on the page borrows from that one object: sections open with a septum (the curved wall between two chambers), the logo is the same shell drawn small, and the one light section is the shell turned inside out, its pearl lining.

The ground is dark but not black: a blue ink (`ink`) with two lifted tones for surfaces. Text is nacre, a cool lavender-white, in three steps of emphasis. Colour beyond that is scarce and specific: rust belongs to the shell's stripes and the small round bullets that echo them; amber, violet and green belong to the app's agent status and mean nothing else. Density is calm and editorial, one idea per section, with real screenshots framed as specimens on the ink rather than glowing on it.

The page refuses the category default of a near-black page with a centred headline over a glowing screenshot. It is local in its materials too: one typeface, self-hosted, and nothing loaded from anywhere else.

**Key Characteristics:**
- Deep-sea ink ground, nacre line and text, rust used only as stripe and bullet.
- One drawn object, the generated nautilus, carries the identity; it is never written over.
- Commissioner for everything but code, with its FLAR axis raised on headings only.
- Sections divided by curved septum hairlines, not boxes or straight rules.
- One pearl-ground section where the page turns inside out.
- Status colours are the app's own and carry only their app meaning.

## Colors

A cool, low-chroma ink and nacre pair with one warm mineral accent and three borrowed status signals.

### Primary
- **Nacre** (`nacre`): the line of the shell, all headings and strong text, the primary button's fill, the focus outline. On ink it is the page's voice.

### Secondary
- **Tiger Rust** (`rust`): the stripes on the shell's outer whorl (in the plate and the logo), the 5-7px round bullets of the `fine` line and of tick lists, and text selection. Never a button, never text.

### Tertiary
- **Waiting Amber** (`wait`), **Working Violet** (`work`), **Idle Green** (`idle`): the app's agent states, shown as 8px dots beside the words Waiting, Working and Idle. They appear only where the app's status is being shown or depicted.

### Neutral
- **Deep-Sea Ink** (`ink`): the page ground, the sticky header, specimen-label backgrounds, and the primary button's text.
- **Lifted Ink** (`ink-2`): the shell's silhouette, media frame backgrounds, table header row.
- **Raised Ink** (`ink-3`): inline code, the active specimen label, the Kelyfos column of the comparison table, progress track.
- **Nacre Mist** (`nacre-2`): body copy, ledes, nav links, notes.
- **Nacre Shade** (`nacre-3`): fine print, captions, footer, leader lines at rest.
- **Hairline** (`line`) and **Strong Hairline** (`line-2`): nacre at 12% and 26%. `line` for table rules, list dividers and the scrolled header edge; `line-2` for septa, ghost-button borders and media frames.
- **Pearl Lining** (`pearl-ground`): the representative tone of the privacy section's ground, which is a 112-degree gradient `#f4e4ee, #e9e4f6, #e3eef0, #ece4f3` crossed by faint 17px concentric growth lines in ink at 4.5%. Text on it is ink, body copy `pearl-2`.

### Named Rules
**The Rust Is Stripe Rule.** Rust appears only as the shell's stripes and the small round marks that echo them (bullets, selection). It never fills a button, colours a word, or tints a surface.

**The Status Is The App's Rule.** Amber, violet and green mean waiting, working and idle, as they do in the app. They are never decoration, never a category colour, never a brand accent.

**The One Pearl Rule.** A page has at most one pearl-ground section, and it is where the page turns inside out (on the landing page, privacy). Everything else sits on ink.

## Typography

**Display Font:** Commissioner (with system-ui, Segoe UI, sans-serif)
**Body Font:** Commissioner, the same variable family
**Label/Mono Font:** ui-monospace stack (Cascadia Mono, SF Mono, Consolas) for code only

**Character:** Commissioner is a Greek designer's face (Kostas Bartsokas) covering Latin and Greek, so the word κέλυφος sets in the same face as the headline. Its FLAR (flare) axis is raised to 60 on headings, giving them a faint carved terminal, and held at 0 for reading text. Self-hosted as three subset woff2 files (latin, latin-ext, greek) under the SIL OFL.

### Hierarchy
- **Display** (650, `clamp(2.5rem, 4.4vw, 4.25rem)`, 1.02, -0.03em, FLAR 60): the hero headline only, balanced wrapping.
- **Headline** (630, `clamp(2rem, 3.5vw, 3.15rem)`, 1.06, -0.025em, FLAR 60): section headings. The closing call to download enlarges it to `clamp(2.4rem, 4.6vw, 4rem)`.
- **Title** (620, 1.2rem, 1.3, -0.01em): sub-heads inside a section, tenets.
- **Lede** (400, `clamp(1.06rem, 1.35vw, 1.22rem)`, 1.55, max 34em): the hero's paragraph; section intros use 1.12rem.
- **Body** (400, 17px, 1.6, max 64ch): all reading text, in Nacre Mist; emphasis in `<b>` lifts to Nacre at weight 600.
- **Label** (400 to 620, 0.875 to 1.06rem): specimen-label names (620, 1.06rem) over notes (0.875rem, Nacre Mist); captions 0.9rem in Nacre Shade.

### Named Rules
**The One Face Rule.** Commissioner sets everything but code. No second display face, no system face in its place.

**The Flare On Headings Rule.** FLAR 60 belongs to display and headline sizes; body and labels stay at FLAR 0.

## Layout

A single centred container, `min(1200px, 100% - 2 * gutter)`, with a fluid gutter. The sticky header is 72px tall on plain ink and gains a `line` bottom edge once the page scrolls. The hero splits 5:7 (text left, plate right) and fills the first viewport up to 820px tall. Sections use generous fluid vertical padding and a `scroll-margin-top` equal to the header. Content inside a section runs as a 1:1 split (headline and copy beside the second column of facts) or a 5:7 side layout with the picture opposite, flipping sides from section to section. Wide screenshots sit below the split, separated by the block gap. The comparison table scrolls horizontally inside its rounded frame with a sticky first column. The "Also inside" list sets in three newspaper columns of at least 260px.

Responsive steps: at 1080px the hero stacks and the plate centres at up to 760px; at 900px the header nav hides (the Download button stays), all splits stack, and tenets go to one column; at 700px the plate's callouts and leaders hide and a 2-column legend of the same four chambers appears below it; at 420px the legend is one column and call-to-action buttons go full width.

## Elevation & Depth

Flat by default. Depth comes from tonal ink steps (`ink` to `ink-2` to `ink-3`) and nacre hairlines, not from shadow. The one shadow in the system belongs to framed media (screenshots, the Files illustration): a long, low, dark drop that sets the frame into the ink rather than lifting a glow off it.

### Shadow Vocabulary
- **Specimen frame** (`box-shadow: 0 28px 60px -28px rgba(0, 0, 0, 0.75), 0 3px 10px rgba(0, 0, 0, 0.3)`): screenshots and app illustrations only.

### Named Rules
**The No Glow Rule.** Nothing on the page emits light. Media sits in a dark shadow on ink; there are no coloured glows, halos or blurred light behind a screenshot.

## Shapes

Two families of form. Organic: the nautilus itself, a generated logarithmic spiral that triples per whorl with 13 septa per whorl, drawn as inline SVG; the septum hairline that opens each section (a 90px-tall curved top border at `line-2`, faded out at both ends with a horizontal mask); round dots for bullets and status. Instrumental: everything a hand touches is softly rounded, from pill buttons (`pill`) to 10px label plates, 12px media frames and a 14px table frame. No sharp corners on interactive or framed elements, and no heavy borders: 1px to 1.5px hairlines throughout.

## Components

### Buttons
Smooth, quiet pills. The primary is the brightest thing on the ink.
- **Shape:** fully rounded pill (`pill`), 1.5px border.
- **Primary:** Nacre fill and border, Ink text, weight 620, 14px 24px. Hover goes to pure white.
- **Ghost:** transparent with a `line-2` border and Nacre text; hover strengthens the border to Nacre Mist.
- **Small:** 9px 16px at 0.92rem, used for the header's Download.
- **Hover / Focus / Active:** colour transitions at 0.2s; active presses down 1px; focus is the global 2px Nacre outline offset 3px. An 18px stroked icon may lead the label.

### Navigation
Header nav links are Nacre Mist at 0.95rem weight 500, no underline, brightening to Nacre on hover. The brand is the small shell mark (34px) beside "Kelyfos" at 1.25rem weight 620. Below 900px the nav hides and only the brand and the small Download pill remain.

### Inline links
Nacre text with a 1px underline at 40% nacre, offset 0.22em, going to full colour on hover. On pearl ground the underline is ink at 45%.

### Cards / Containers
There are no cards. Groups are separated by a hairline above them (tenets: 1.5px ink at 22% on pearl; "Also inside": `line` top rule per item) or by framing real media.
- **Media frame:** `frame` radius, 1px `line-2` border, `ink-2` behind the image, specimen-frame shadow. Crops of a screenshot are done inside the frame with CSS custom properties, never by exporting a new image.

### Comparison table
Inside a `line`-bordered frame of radius `table`; 16px 18px cells, `line` row rules, tabular numerals. The header row is `ink-2`; the Kelyfos column is `ink-3` with Nacre text and the small shell beside its name; other cells are Nacre Mist at 0.95rem. A dated sources line sits below in Nacre Shade.

### Specimen Plate (signature)
The cut nautilus at hero scale. The shell's silhouette is `ink-2`, chambers carry the nacre gradient (pink to lavender to green) at 7% opacity, and the four largest chambers are links at 26%, rising to 50% when they or their label are hovered or focused. Septa are 0.62 nacre line, the whorl and lip 1.05; the siphuncle runs through the chambers at 40% nacre. Rust stripes are clipped to the outer wall. Each named chamber has a pin and a hairline leader (Nacre Shade, brightening to Nacre with its label) to a specimen label set below the drawing on clear ink: name in Nacre at 620, note in Nacre Mist beneath, on an `ink` plate that turns `ink-3` when active. On load the shell grows once from its centre: the whorl draws in 1.3s, septa draw in sequence (34ms apart), the lip follows, then chambers and labels fade in, all on `cubic-bezier(0.16, 1, 0.3, 1)` and only when reduced motion is not requested.

### Shell Mark (signature)
The logo is the same generated shell, small, in the header: ink silhouette, rust stripes, nacre septa. Its chambers fill with nacre, innermost first, as the page is read. The standalone SVG (`site/assets/kelyfos-shell.svg`) is the favicon and the table's column mark.

### Status Dots
8px round dots in `wait`, `work` and `idle`, set beside their state's name in a two-column grid (dot, text). Within the plate's Agents label they appear as a row of three.

## Do's and Don'ts

### Do:
- **Do** set every surface on Deep-Sea Ink, with depth from `ink-2` and `ink-3` and edges from `line` and `line-2` hairlines.
- **Do** keep text clear of the drawing: specimen labels sit on clear ink with a hairline leader to their chamber.
- **Do** open a section with the septum hairline when it follows another dark section.
- **Do** use Commissioner from the site's own font files, with FLAR 60 on display and headline sizes.
- **Do** show the real app in media frames with the specimen-frame shadow, and say in the caption when its data is made up.
- **Do** run every entrance animation once, on `cubic-bezier(0.16, 1, 0.3, 1)`, and drop it under `prefers-reduced-motion`.

### Don't:
- **Don't** write text over the shell drawing.
- **Don't** use rust for buttons, words or surfaces; it is the stripe and the bullet only.
- **Don't** use the status colours for anything but waiting, working and idle.
- **Don't** add a second pearl-ground section to a page.
- **Don't** put a coloured glow or halo behind a screenshot or the shell.
- **Don't** load a font, image, script or stylesheet from anywhere else; everything is served from `site/`.
- **Don't** use kickers or eyebrow labels above headings, or a second display typeface.
