/**
 * Marks a terminal as running Claude Code. Sits next to the status dot rather
 * than replacing it: the dot says what is happening, this says who is doing it,
 * and a tab can be busy for reasons that have nothing to do with an agent.
 *
 * A bare glyph, grey, white on the tab in front. It was a pill that spelled
 * "Claude", on the reasoning that an unlabelled mark is a shape the user has
 * to have learnt; with a Claude session in most tabs that word repeated across
 * the whole strip and took the room the titles needed. Not Claude's orange
 * either: beside an amber "waiting" dot a second warm mark read as a second
 * signal, and colour in a tab means state and nothing else. The tooltip still
 * says it in words.
 */
export function ClaudeMark({ title }: { title?: string }) {
  return (
    <span className="claude-mark" title={title ?? "Claude"} aria-label="Claude">
      <svg
        viewBox="0 0 24 24"
        width="11"
        height="11"
        aria-hidden="true"
        focusable="false"
      >
        {/* A six-armed burst: legible at 11px, where anything with interior
            detail turns into a smudge. */}
        <g
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          fill="none"
        >
          <path d="M12 3.5v17" />
          <path d="M4.6 7.75l14.8 8.5" />
          <path d="M4.6 16.25l14.8-8.5" />
        </g>
      </svg>
    </span>
  );
}
