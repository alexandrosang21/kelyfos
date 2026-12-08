import { goToConnection } from "../../lib/openConnection";
import type { ForwardKind, PortForward } from "../../lib/types";
import { useConnectionsStore } from "../../stores/connections";
import { useShellStore } from "../../stores/shell";
import { PencilIcon } from "../common/icons";

/** Named for what each does, as the host form names them. */
const KIND: Record<ForwardKind, string> = { local: "Local", remote: "Remote", dynamic: "SOCKS" };

/** Where the traffic goes in, and where it comes out, in words. */
function route(f: PortForward) {
  if (f.kind === "dynamic") return { from: `localhost:${f.listenPort}`, to: "a SOCKS proxy through the server" };
  if (f.kind === "local") return { from: `localhost:${f.listenPort}`, to: `${f.targetHost}:${f.targetPort}` };
  return { from: `server:${f.listenPort}`, to: `${f.targetHost}:${f.targetPort}` };
}

/**
 * Every forwarding rule, by host. A rule belongs to its host and opens with
 * its session (ssh -L, -R, -D on the command line Kelyfos builds), so this
 * page only gathers them in one place: changing one is editing its host, in
 * the form docked beside the page, and starting one is connecting.
 */
export function ForwardsPage() {
  const connections = useConnectionsStore((s) => s.connections);
  const editHost = useShellStore((s) => s.editHost);
  const editor = useShellStore((s) => s.hostEditor);

  const hosts = connections
    .filter((c) => c.forwards.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
  const total = hosts.reduce((n, c) => n + c.forwards.length, 0);

  return (
    <>
      <h2>Port forwarding</h2>
      <p className="hosts-page-lede">
        Ports a host opens with its session: a local port that reaches through the server, a
        server port that reaches back here, or a SOCKS proxy. They start when you connect and
        stop when the session ends.
      </p>

      {total === 0 ? (
        <p className="hosts-home-none">
          No host forwards a port yet. Edit a host and add a rule under Port forwarding.
        </p>
      ) : (
        hosts.map((c) => (
          <section key={c.id} className="hosts-group">
            <h3>
              {c.name}
              <span>{c.forwards.length}</span>
            </h3>
            <div className={`fwd-list${editor === c.id ? " editing" : ""}`}>
              {c.forwards.map((f, i) => {
                const r = route(f);
                return (
                  <div key={i} className="fwd-row">
                    <span className={`fwd-kind ${f.kind}`}>{KIND[f.kind]}</span>
                    <span className="fwd-route">
                      <code>{r.from}</code>
                      <span aria-hidden>→</span>
                      <span className={`fwd-to${f.kind === "dynamic" ? " words" : ""}`}>{r.to}</span>
                    </span>
                  </div>
                );
              })}
              <div className="fwd-actions">
                <button className="btn small" onClick={() => goToConnection(c)}>
                  Connect
                </button>
                <button className="btn small ghost" onClick={() => editHost(c.id)}>
                  <PencilIcon size={13} />
                  Edit rules
                </button>
              </div>
            </div>
          </section>
        ))
      )}
    </>
  );
}
