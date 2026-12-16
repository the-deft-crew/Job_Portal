// middleware.js — Vercel Routing Middleware for /api/*: forwards the request to the tdc server so the browser only ever
// talks to the jobs site (one site: the login cookie is first-party here, also on iPhone / Safari).
// It adds what the server needs to trust the request (server: services/clientAddress.js, routes/jobsWeb.routes.js):
//   x-tdc-jobs-proxy   JOBS_PROXY_SECRET (a Vercel environment variable, the same value as on Railway; never in the repo)
//   x-tdc-visitor-ip   the visitor's address as Vercel's edge set it (x-real-ip; Vercel overwrites what a client sends)
// Only a short allow-list of request headers goes on, and of the cookies only tdc_jobs. The server's answer (status,
// body, Set-Cookie) comes back as is. vercel.json's /api rewrite stays as the fallback (without the secret: public
// job lists still work, signing in doesn't).
//   JOBS_API_ORIGIN (optional): the server to forward to; default the production server (a staging site sets staging).
export const config = { matcher: ["/api/:path*"] };

const DEFAULT_ORIGIN = "https://the-deft-crew-production.up.railway.app";
// x-tdc-suspension (feat/account-suspension): this site shows a suspended account's until / reason
const PASS = ["content-type", "accept", "accept-language", "user-agent", "origin", "x-tdc-jobs", "x-tdc-suspension"];
const IP = /^(?:\d{1,3}(?:\.\d{1,3}){3}|[0-9a-f:]{2,39}(?::\d{1,3}(?:\.\d{1,3}){3})?)$/i;

/** only the tdc_jobs cookie, never anything else the browser holds for this site */
export function jobsCookie(header) {
  const part = String(header || "").split(";").map((s) => s.trim()).find((s) => s.startsWith("tdc_jobs="));
  return part || "";
}

/** the request headers sent to the server */
export function forwardHeaders(request, env = {}) {
  const h = {};
  for (const k of PASS) { const v = request.headers.get(k); if (v) h[k] = v; }
  const c = jobsCookie(request.headers.get("cookie"));
  if (c) h.cookie = c;
  h["accept-encoding"] = "identity"; // the body is passed back as is: never decoded twice
  const ip = String(request.headers.get("x-real-ip") || "").trim();
  const secret = String(env.JOBS_PROXY_SECRET || "");
  if (secret && IP.test(ip)) { h["x-tdc-jobs-proxy"] = secret; h["x-tdc-visitor-ip"] = ip; }
  return h;
}

/** the same path and query on the server */
export function upstreamUrl(request, env = {}) {
  const u = new URL(request.url);
  const origin = String(env.JOBS_API_ORIGIN || DEFAULT_ORIGIN).replace(/\/+$/, "");
  return `${origin}${u.pathname}${u.search}`;
}

export default async function middleware(request, _context, fetchImpl = fetch) {
  const env = (typeof process !== "undefined" && process.env) || {};
  const hasBody = !["GET", "HEAD"].includes(request.method);
  const res = await fetchImpl(upstreamUrl(request, env), {
    method: request.method,
    headers: forwardHeaders(request, env),
    body: hasBody ? request.body : undefined,
    duplex: hasBody ? "half" : undefined,
    redirect: "manual",
  });
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: res.headers });
}
