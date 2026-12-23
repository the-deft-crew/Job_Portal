// The server, always through this site's own /api (middleware.js forwards it): same origin, so the tdc_jobs cookie
// goes along by itself. Every call says it comes from the jobs site (x-tdc-jobs: 1; the server checks it on writes).
export class ApiError extends Error {
  constructor(message, { status, code, data } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

// feat/account-suspension: a suspended (or older banned) account's answer, for the notice (src/auth.jsx listens)
export const SUSPENDED_EVENT = "tdc:suspended";
export const isSuspendedCode = (code) => code === "ACCOUNT_SUSPENDED" || code === "ACCOUNT_BANNED";

export async function api(path, { method = "GET", body, form, signal } = {}) {
  // x-tdc-suspension: the server adds until (Karachi time), permanent and the reason in plain words
  const headers = { accept: "application/json", "x-tdc-jobs": "1", "x-tdc-suspension": "1" };
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers["content-type"] = "application/json"; payload = JSON.stringify(body); }
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: payload, credentials: "same-origin", signal });
  } catch (e) {
    if (e?.name === "AbortError") throw e;
    throw new ApiError("can't reach tdc right now. check your connection and try again.", { status: 0, code: "NETWORK" });
  }
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  if (!res.ok && isSuspendedCode(data?.code) && typeof window !== "undefined") window.dispatchEvent(new CustomEvent(SUSPENDED_EVENT, { detail: data }));
  if (!res.ok) throw new ApiError(data?.message || `something went wrong (${res.status})`, { status: res.status, code: data?.code, data });
  return data;
}

export const scholarshipsApi = {
  list: async (signal) => {
    const data = await api("/admin/exchange/all", { signal });
    if (!Array.isArray(data)) throw new ApiError("Couldn't load scholarships.");
    return data;
  },
};

export const jobsApi = {
  list: (params, signal) => api(`/jobs-web/jobs?${new URLSearchParams(params)}`, { signal }),
  one: (id) => api(`/jobs-web/jobs/${encodeURIComponent(id)}`),
  company: (slug) => api(`/jobs-web/companies/${encodeURIComponent(slug)}`),
  facets: () => api("/jobs-web/facets"),
  config: () => api("/jobs-web/config"),
  health: () => api("/jobs-web/health"), // fix/jobs-site-launch: works while jobsSiteV1 is off
  report: (id, reason, note) => api(`/jobs-web/jobs/${encodeURIComponent(id)}/report`, { method: "POST", body: { reason, note } }),
  login: (email, password) => api("/jobs-web/login", { method: "POST", body: { email, password } }),
  logout: () => api("/jobs-web/logout", { method: "POST", body: {} }),
  me: () => api("/jobs-web/me"),
  resumes: () => api("/jobs-web/resumes"),
  apply: (id, form) => api(`/jobs-web/apply/${encodeURIComponent(id)}`, { method: "POST", form }),
  myApplications: () => api("/jobs-web/my-applications"),
  // forgot password: the app's own three steps (e-mail → code → new password)
  forgot: (emailOrPhone) => api("/auth/forgot-password", { method: "POST", body: { emailOrPhone } }),
  verifyCode: (userId, otp) => api("/auth/verify-otp", { method: "POST", body: { userId, otp } }),
  resetPassword: (resetToken, newPassword) => api("/auth/reset-password", { method: "POST", body: { resetToken, newPassword } }),
};

// the same links the server gives in /config, for the first paint
export const STORE = {
  android: "https://play.google.com/store/apps/details?id=com.aqkhan110.tdc",
  ios: "https://apps.apple.com/app/id6765877675",
  app: "https://go.gettdc.pk",
};
export const PARTNER_PORTAL = "https://gettdc.pk/login";
