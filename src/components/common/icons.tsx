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
