import { hostAddress, hostInitial, jumpPath } from "../../lib/hosts";
import { tagColor } from "../../lib/tags";
import { useConnectionsStore } from "../../stores/connections";
import { useSettingsStore } from "../../stores/settings";

interface Props {
  connectionId: string;
  /** Uncover the terminal, to read what ssh is doing (its -v lines, say). */
  onShow: () => void;
  /** Give up: close the tab, which ends the ssh process. */
  onClose: () => void;
}

/**
 * What an ssh tab shows while ssh is still reaching the server, the way
 * Termius shows its connecting screen. The route is drawn as the app draws
 * agents: a line with a stop per station, this computer first, then each
 * jump host, then the server, and a light running along it.
 *
 * Kelyfos does none of the connecting (OpenSSH does, in the terminal), so it
 * cannot know when the login is done. The card is up from the start until
 * the first thing ssh prints that a person can read: the server's welcome,
 * or a question (password, host key), which must never be covered. See
 * `hasVisibleText` in XtermView.
 */
export function ConnectingCard({ connectionId, onShow, onClose }: Props) {
  const connections = useConnectionsStore((s) => s.connections);
  const tagColors = useSettingsStore((s) => s.tagColors);
  const c = connections.find((x) => x.id === connectionId);
  if (!c) return null;

  const stops = ["This computer", ...jumpPath(c, connections), c.name];

  return (
    <div className="ssh-connecting" role="status" aria-live="polite">
      <div className="connecting-card">
        <div className="connecting-head">
          <span
            className={`host-avatar${c.tags.length ? "" : " untagged"}`}
            style={
              c.tags.length
                ? ({ "--host-color": tagColor(c.tags[0], tagColors) } as React.CSSProperties)
                : undefined
            }
          >
            {hostInitial(c.name)}
          </span>
          <span className="host-text">
            <span className="item-name">{c.name}</span>
            <span className="host-address">SSH {hostAddress(c)}</span>
          </span>
        </div>

        <ol className="connecting-line" aria-label={`Route: ${stops.join(", then ")}`}>
          {stops.map((name, i) => (
            <li key={i} className={i === 0 ? "from" : i === stops.length - 1 ? "to" : "via"}>
              <span className="connecting-stop" />
              <span className="connecting-name">{name}</span>
            </li>
          ))}
        </ol>

        <div className="connecting-foot">
          <span>Connecting…</span>
          <span className="connecting-actions">
            <button className="btn small ghost" onClick={onShow}>
              Show terminal
            </button>
            <button className="btn small" onClick={onClose}>
              Close
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}
