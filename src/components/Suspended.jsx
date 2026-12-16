// feat/account-suspension: the jobs site's message for a suspended student account. Until when (Karachi time) or
// "permanently", the reason in plain words, appeals happen in the tdc app, and "sign out" (the server has already
// signed the account out; this clears the message). Shown at the top of every page and on the log-in page.
import { STORE } from "../api";
import { useAuth } from "../auth";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "20 Dec 2026, 3:00 pm": Karachi is UTC+5 all year, the same on every device */
export function karachiText(d) {
  const t = new Date(d).getTime();
  if (!Number.isFinite(t)) return "";
  const k = new Date(t + 5 * 3600e3);
  const h = k.getUTCHours();
  return `${k.getUTCDate()} ${MONTHS[k.getUTCMonth()]} ${k.getUTCFullYear()}, ${h % 12 || 12}:${String(k.getUTCMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

export function untilLine(s) {
  if (!s || s.permanent || (!s.until && !s.untilText)) return "permanently";
  if (s.untilText) return `until ${String(s.untilText).replace(/\s*\(Karachi time\)$/, "")} (Karachi time)`;
  return `until ${karachiText(s.until)} (Karachi time)`;
}

export default function SuspendedNotice({ suspension }) {
  const { logout } = useAuth();
  if (!suspension) return null;
  return (
    <section className="note note-error suspended-note" role="alert" aria-labelledby="suspended-title" data-testid="suspended-note">
      <h2 id="suspended-title" style={{ margin: "0 0 6px", fontSize: 18 }}>Your tdc account is suspended</h2>
      <p style={{ margin: "0 0 6px" }}>It's suspended <b data-testid="suspended-until">{untilLine(suspension)}</b>.{suspension.reason ? <> Why: {suspension.reason}.</> : null}</p>
      <p style={{ margin: "0 0 10px" }}>You can send an appeal in the <a href={STORE.app}>tdc app</a>: sign in there to see the details.</p>
      {/* fix/suspension-check: after a refused log-in nobody is signed in: "Close" (it said "Sign out") */}
      <button type="button" className="btn btn-line btn-sm" onClick={() => logout()}>{suspension.wasSignedIn ? "Sign out" : "Close"}</button>
    </section>
  );
}
