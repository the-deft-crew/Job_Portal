// The app's own reset: a code by email, then a new password (the same account works in the app and here)
import { useState } from "react";
import { Link } from "react-router-dom";
import { jobsApi } from "../api";
import { ErrorNote } from "../components/Status";
import useTitle from "../lib/useTitle";

export default function ForgotPassword() {
  useTitle("forgot password", { noindex: true });
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState("");
  const [code, setCode] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = (fn) => async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try { await fn(); } catch (err) { setError(err); } finally { setBusy(false); }
  };
  return (
    <div className="narrow account-panel account-recovery">
      <h1>Reset your password</h1>
      {step === "email" && (
        <form className="form" onSubmit={run(async () => { const r = await jobsApi.forgot(email.trim()); setUserId(r.userId); setStep("code"); })}>
          <p className="muted">we'll email you a code.</p>
          <label>email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <ErrorNote error={error} />
          <button className="btn btn-dark btn-block" disabled={busy}>{busy ? "sending…" : "send the code"}</button>
        </form>
      )}
      {step === "code" && (
        <form className="form" onSubmit={run(async () => { const r = await jobsApi.verifyCode(userId, code.trim()); setResetToken(r.resetToken); setStep("password"); })}>
          <p className="muted">enter the code we sent to {email}.</p>
          <label>code<input inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} /></label>
          <ErrorNote error={error} />
          <button className="btn btn-dark btn-block" disabled={busy}>{busy ? "checking…" : "continue"}</button>
        </form>
      )}
      {step === "password" && (
        <form className="form" onSubmit={run(async () => { await jobsApi.resetPassword(resetToken, password); setStep("done"); })}>
          <label>new password<input type="password" minLength={6} required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <ErrorNote error={error} />
          <button className="btn btn-dark btn-block" disabled={busy}>{busy ? "saving…" : "set the new password"}</button>
        </form>
      )}
      {step === "done" && (
        <div className="form"><p role="status">your password is changed, here and in the app.</p><Link className="btn btn-dark btn-block" to="/login">log in</Link></div>
      )}
    </div>
  );
}
