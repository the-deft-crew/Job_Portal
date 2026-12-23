// middleware.js — Vercel Routing Middleware for /api/*: forwards the request to the tdc server so the browser only ever
// talks to the jobs site (one site: the login cookie is first-party here, also on iPhone / Safari).
// It adds what the server needs to trust the request (server: services/clientAddress.js, routes/jobsWeb.routes.js):
//   x-tdc-jobs-proxy   JOBS_PROXY_SECRET (a Vercel environment variable, the same value as on Railway; never in the repo)
//   x-tdc-visitor-ip   the visitor's address as Vercel's edge set it (x-real-ip; Vercel overwrites what a client sends)
// Only a short allow-list of request headers goes on, and of the cookies only tdc_jobs. The server's answer (status,
// body, Set-Cookie) comes back as is. vercel.json's /api rewrite stays as the fallback (without the secret: public
// job lists still work, signing in doesn't).
//   JOBS_API_ORIGIN (optional): the server to forward to; default the production server (a staging site sets staging).
// fix/jobs-site-launch: also /sitemap.xml (built from the server's live jobs) and the job / company pages, whose HTML
// gets that page's title, description and share tags (link previews don't run JavaScript). Those always answer:
// when the server can't be reached the sitemap lists the fixed pages and a page keeps the default tags.
import { seoFor, seoHead, jobDescription, SITE, STATIC_PAGES } from "./src/lib/seo.js";
export const config = { matcher: ["/api/:path*", "/sitemap.xml", "/jobs/:id", "/companies/:slug"] };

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

const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** sitemap.xml: the fixed pages, every live job, every company with open jobs */
export function sitemapXml(data) {
  const urls = STATIC_PAGES.map((p) => ({ loc: `${SITE}${p}` }));
  for (const j of data?.jobs || []) if (/^[0-9a-f]{24}$/i.test(j.id)) urls.push({ loc: `${SITE}/jobs/${j.id}`, lastmod: j.updatedAt });
  for (const c of data?.companies || []) if (/^[a-z0-9-]{1,80}$/.test(c)) urls.push({ loc: `${SITE}/companies/${c}` });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${xml(u.loc)}</loc>${u.lastmod && !isNaN(Date.parse(u.lastmod)) ? `<lastmod>${new Date(u.lastmod).toISOString().slice(0, 10)}</lastmod>` : ""}</url>`).join("\n")}\n</urlset>\n`;
}

/** index.html with the page's tags in place of the defaults (everything between the SEO comment's title and twitter:image) */
export function withSeo(html, s) {
  const start = html.indexOf("<title>");
  const endTag = '<meta name="twitter:image"';
  const end = html.indexOf(endTag);
  if (start < 0 || end < start) return html;
  const close = html.indexOf(">", end) + 1;
  return html.slice(0, start) + seoHead(s) + html.slice(close);
}

async function serverJson(request, env, path, fetchImpl) {
  const origin = String(env.JOBS_API_ORIGIN || DEFAULT_ORIGIN).replace(/\/+$/, "");
  const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const t = ctl ? setTimeout(() => ctl.abort(), 4000) : null;
  try {
    const res = await fetchImpl(`${origin}/api${path}`, { headers: { ...forwardHeaders(request, env), accept: "application/json" }, signal: ctl?.signal });
    return res.ok ? await res.json() : { _status: res.status };
  } catch { return null; } finally { if (t) clearTimeout(t); }
}

/** a job or company page: the SPA's index.html with that page's tags */
async function pageWithSeo(request, env, fetchImpl) {
  const u = new URL(request.url);
  const html = await (await fetchImpl(new URL("/index.html", u.origin).toString())).text();
  let s = null;
  const job = u.pathname.match(/^\/jobs\/([0-9a-f]{24})\/?$/i);
  const company = u.pathname.match(/^\/companies\/([^/]+)\/?$/);
  if (job) {
    const d = await serverJson(request, env, `/jobs-web/jobs/${job[1]}`, fetchImpl);
    if (d?.job) s = seoFor({ title: `${d.job.title} at ${d.job.company?.name || "a company"}`, description: jobDescription(d.job), path: u.pathname, image: d.job.company?.logo, type: "article" });
    else if (d?._status === 404) s = seoFor({ title: "job not found", path: u.pathname, noindex: true });
  } else if (company) {
    const d = await serverJson(request, env, `/jobs-web/companies/${encodeURIComponent(company[1])}`, fetchImpl);
    if (d?.company) s = seoFor({ title: d.company.name, description: `Open jobs and internships at ${d.company.name} on tdc.`, path: u.pathname, image: d.company.logo });
  }
  return new Response(s ? withSeo(html, s) : html, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=300" } });
}

export default async function middleware(request, _context, fetchImpl = fetch) {
  const env = (typeof process !== "undefined" && process.env) || {};
  const path = new URL(request.url).pathname;
  if (path === "/sitemap.xml") {
    const data = await serverJson(request, env, "/jobs-web/sitemap", fetchImpl);
    return new Response(sitemapXml(data && !data._status ? data : null), { status: 200, headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=0, s-maxage=900" } });
  }
  if (!path.startsWith("/api/")) {
    try { return await pageWithSeo(request, env, fetchImpl); } catch {
      return new Response(await (await fetchImpl(new URL("/index.html", request.url).toString())).text(), { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
    }
  }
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
