import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { PARTNER_PORTAL } from "../api";
import { useAuth } from "../auth";
import { ErrorNote } from "../components/Status";
import SuspendedNotice from "../components/Suspended";
import { isSuspendedCode } from "../api";
import useTitle from "../lib/useTitle";

// only paths on this site after logging in (never an outside address)
export const safeNext = (n) => (typeof n === "string" && /^\/(?!\/)[^\s]*$/.test(n) ? n : "/jobs");

export default function Login() {
  useTitle("log in", { noindex: true });
  const { user, login, suspension } = useAuth();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (user) return <Navigate to={next} replace />;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try { await login(email.trim(), password); nav(next, { replace: true }); } catch (err) { setError(err); setBusy(false); }
  };
  return (
    <div className="account-layout">
      <aside className="account-intro">
        <h2>Your next opportunity starts here.</h2>
        <p>Apply with your tdc resume or a PDF and track the applications you submit through tdc Jobs.</p>
        <Link to="/jobs">Browse jobs and internships <span aria-hidden="true">&rarr;</span></Link>
      </aside>
      <section className="account-panel" aria-labelledby="login-title">
        <h1 id="login-title">Log in</h1>
        <p className="muted">Use your tdc student account to continue.</p>
        <form className="form" onSubmit={submit}>
          <label>email<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <div className="password-field">
            <label htmlFor="login-password">password</label>
            <div>
              <input id="login-password" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" className="linkish" aria-controls="login-password" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Hide" : "Show"}</button>
            </div>
          </div>
          {isSuspendedCode(error?.code) || (suspension && !error) ? (
            <SuspendedNotice suspension={suspension} />
          ) : error?.code === "PARTNER_ACCOUNT" ? (
            <p className="note note-error" role="alert">Please use the partner portal: <a href={error.data?.url || PARTNER_PORTAL}>{(error.data?.url || PARTNER_PORTAL).replace(/^https:\/\//, "")}</a></p>
          ) : error?.code === "VERIFY_IN_APP" ? (
            <p className="note note-error" role="alert">confirm your email in the tdc app first, then log in here.</p>
          ) : <ErrorNote error={error} />}
          <button className="btn btn-yellow btn-block" disabled={busy}>{busy ? "logging in…" : "log in"}</button>
          <div className="row-between small"><Link to="/forgot-password">forgot password?</Link><Link to="/signup">sign up</Link></div>
        </form>
        <p className="account-support">Hiring? <a href={PARTNER_PORTAL}>Open the employer portal</a></p>
      </section>
    </div>
  );
}
