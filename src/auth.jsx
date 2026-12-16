// Who is signed in: asked once (GET /jobs-web/me); the cookie itself is httpOnly, the page never sees it.
// feat/account-suspension: a suspended account is signed out by the server (its cookie cleared); the answer's until /
// reason is kept here for the notice (components/Suspended.jsx) until the visitor closes it ("sign out").
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { SUSPENDED_EVENT, jobsApi } from "./api";

const AuthContext = createContext({ user: null, ready: false, suspension: null });

/** what the notice needs from the server's answer */
export const suspensionOf = (d) => (d ? {
  until: d.until || null,
  untilText: d.untilText || null,
  permanent: !!d.permanent || d.accountStatus === "banned" || (!d.until && !d.untilText),
  reason: typeof d.reason === "string" ? d.reason : "",
} : null);

export function AuthProvider({ children, initialUser }) {
  const [user, setUser] = useState(initialUser ?? null);
  const [ready, setReady] = useState(initialUser !== undefined);
  const [suspension, setSuspension] = useState(null);
  const userRef = useRef(user);
  userRef.current = user;
  useEffect(() => {
    // wasSignedIn: the notice's button signs out a session that was open, or just closes after a refused log-in
    const on = (e) => { setSuspension({ ...suspensionOf(e.detail), wasSignedIn: !!userRef.current }); setUser(null); };
    window.addEventListener(SUSPENDED_EVENT, on);
    return () => window.removeEventListener(SUSPENDED_EVENT, on);
  }, []);
  useEffect(() => {
    if (initialUser !== undefined) return;
    let live = true;
    jobsApi.me().then((r) => live && setUser(r.user)).catch(() => live && setUser(null)).finally(() => live && setReady(true));
    return () => { live = false; };
  }, [initialUser]);
  const login = useCallback(async (email, password) => {
    const r = await jobsApi.login(email, password);
    setSuspension(null);
    setUser(r.user);
    return r.user;
  }, []);
  const logout = useCallback(async () => {
    setSuspension(null);
    try { await jobsApi.logout(); } finally { setUser(null); }
  }, []);
  return <AuthContext.Provider value={{ user, ready, login, logout, setUser, suspension }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
