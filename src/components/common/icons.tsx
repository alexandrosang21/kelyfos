/**
 * Small stroked glyphs shared by the panels and tabs: one 24-unit grid, one
 * 2px stroke, drawn at the size the caller asks for. Text characters (↑ ↻ ✓ ▸)
 * used to stand in for these, and each one came out in whatever font the
 * fallback chain found, at its own weight and baseline.
 */
interface Props {
  size?: number;
}

function Glyph({ size = 14, children }: Props & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
    >
      {children}
    </svg>
  );
}

export const CheckIcon = (p: Props) => (
  <Glyph {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Glyph>
);

export const CrossIcon = (p: Props) => (
  <Glyph {...p}>
    <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
  </Glyph>
);

export const ArrowUpIcon = (p: Props) => (
  <Glyph {...p}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </Glyph>
);

export const ArrowDownIcon = (p: Props) => (
  <Glyph {...p}>
    <path d="M12 5v14M6 13l6 6 6-6" />
  </Glyph>
);

export const ArrowLeftIcon = (p: Props) => (
  <Glyph {...p}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </Glyph>
);

export const ArrowRightIcon = (p: Props) => (
  <Glyph {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Glyph>
);

export const RefreshIcon = (p: Props) => (
  <Glyph {...p}>
    <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
  </Glyph>
);

/** Points right when closed; `.folder-caret.open` turns it down. */
export const ChevronIcon = (p: Props) => (
  <Glyph {...p}>
    <path d="m9 6 6 6-6 6" />
  </Glyph>
);

export const SearchIcon = (p: Props) => (
  <Glyph {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </Glyph>
);

export const PencilIcon = (p: Props) => (
  <Glyph {...p}>
    <path d="M4 20h4L19 9a2.83 2.83 0 0 0-4-4L4 16z" />
    <path d="m13.5 6.5 4 4" />
  </Glyph>
);

/** Four tiles: a page of everything, as opposed to one open item. */
export const GridIcon = (p: Props) => (
  <Glyph {...p}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
  </Glyph>
);

export const PlusIcon = (p: Props) => (
  <Glyph {...p}>
    <path d="M12 5v14M5 12h14" />
  </Glyph>
);

/** Two ways along one line: a port forwarded through. */
export const ForwardIcon = (p: Props) => (
  <Glyph {...p}>
    <path d="M4 8h13M13 4l4 4-4 4" />
    <path d="M20 16H7M11 12l-4 4 4 4" />
  </Glyph>
);

/** A key's fingerprint: what known_hosts holds for each server. */
export const FingerprintIcon = (p: Props) => (
  <Glyph {...p}>
    <path d="M6.5 18.5A9 9 0 0 1 5 13a7 7 0 0 1 14 0v1" />
    <path d="M9 20a10 10 0 0 1-1.5-6 4.5 4.5 0 0 1 9 0c0 2.5-.4 4.6-1.2 6.4" />
    <path d="M12 13.5c0 2.6-.5 5-1.6 6.9" />
    <path d="M17.6 5.4A9.5 9.5 0 0 0 6.4 5.4" />
  </Glyph>
);

/** Sliders: a terminal set up a certain way. */
export const PresetIcon = (p: Props) => (
  <Glyph {...p}>
    <path d="M5 6h8M17 6h2M5 12h2M11 12h8M5 18h10M19 18h0" />
    <circle cx="15" cy="6" r="2" />
    <circle cx="9" cy="12" r="2" />
    <circle cx="17" cy="18" r="2" />
  </Glyph>
);

/** A folder: a host's files (the Files tab, over SFTP). */
export const FolderIcon = (p: Props) => (
  <Glyph {...p}>
    <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
  </Glyph>
);

/** A pane with a second one beside it: split to the right. */
export const SplitRightIcon = (p: Props) => (
  <Glyph {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
    <path d="M12 4.5v15" />
  </Glyph>
);

/** A pane with a second one under it: split downwards. */
export const SplitDownIcon = (p: Props) => (
  <Glyph {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
    <path d="M3.5 12h17" />
  </Glyph>
);

/** Corners pulled outwards: let one pane fill its tab. */
export const MaximizeIcon = (p: Props) => (
  <Glyph {...p}>
    <path d="M14.5 4.5h5v5M9.5 19.5h-5v-5M19.5 4.5 14 10M4.5 19.5 10 14" />
  </Glyph>
);

/** Corners drawn back in: put the panes back side by side. */
export const RestoreIcon = (p: Props) => (
  <Glyph {...p}>
    <path d="M19.5 9.5h-5v-5M4.5 14.5h5v5M14.5 9.5l5-5M9.5 14.5l-5 5" />
  </Glyph>
);
