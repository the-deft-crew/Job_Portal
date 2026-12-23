// fix/jobs-site-launch: sitemap.xml, robots.txt, per-page title / description / canonical / Open Graph / Twitter tags,
// job and company link previews written by the middleware, every API call through /api (the forwarder adds
// JOBS_PROXY_SECRET), and the /health page.
import fs from "fs";
import path from "path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import App from "../src/App";
import middleware, { sitemapXml, withSeo } from "../middleware.js";
import { canonicalUrl, seoFor, seoHead, STATIC_PAGES } from "../src/lib/seo";
import { mockFetch, renderAt, Route } from "./helpers";

const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(path.join(dir, f.name)) : [path.join(dir, f.name)]));
const meta = (sel) => document.head.querySelector(sel)?.getAttribute("content");
const JOB_ID = "6a1b2c3d4e5f60718293a4b5";
const job = { id: JOB_ID, title: "Data Analyst", status: "open", type: "Full-time", city: "karachi", location: "Karachi, Pakistan", description: "Work with <data> & reports.", company: { name: "Hire Co", slug: "hire-co", logo: "https://res.cloudinary.com/x/logo.png" }, postedAt: "2026-12-01T00:00:00Z", deadline: "2027-01-31T00:00:00Z" };

afterEach(() => { vi.unstubAllGlobals(); });

describe("robots.txt", () => {
  const robots = read("public/robots.txt").replace(/\r/g, "");
  test("allows the site, points at the sitemap", () => {
    expect(robots).toMatch(/^User-agent: \*$/m);
    expect(robots).toMatch(/^Allow: \/$/m);
    expect(robots).toMatch(/^Sitemap: https:\/\/jobs\.gettdc\.pk\/sitemap\.xml$/m);
  });
  test("keeps the API, sign-in and form pages out", () => {
    for (const p of ["/api/", "/login", "/forgot-password", "/applications", "/health", "/jobs/*/apply"]) expect(robots).toContain(`Disallow: ${p}\n`.replace("\n", ""));
  });
});

describe("sitemap.xml", () => {
  test("the fixed pages, every live job (with lastmod), every company; odd ids and slugs skipped; escaped", () => {
    const x = sitemapXml({ jobs: [{ id: JOB_ID, updatedAt: "2026-12-20T10:00:00.000Z" }, { id: "../etc", updatedAt: "x" }], companies: ["hire-co", "bad slug<"] });
    expect(x.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')).toBe(true);
    for (const p of STATIC_PAGES) expect(x).toContain(`<loc>https://jobs.gettdc.pk${p}</loc>`);
    expect(x).toContain(`<url><loc>https://jobs.gettdc.pk/jobs/${JOB_ID}</loc><lastmod>2026-12-20</lastmod></url>`);
    expect(x).toContain("<loc>https://jobs.gettdc.pk/companies/hire-co</loc>");
    expect(x).not.toContain("etc");
    expect(x).not.toContain("bad slug");
    expect(x.match(/<url>/g).length).toBe(STATIC_PAGES.length + 2);
  });
  test("served by the middleware from the server's list (through the forwarder headers)", async () => {
    const seen = [];
    const f = async (url, init) => { seen.push({ url, init }); return { ok: true, status: 200, json: async () => ({ jobs: [{ id: JOB_ID, updatedAt: "2026-12-20T00:00:00Z" }], companies: ["hire-co"] }) }; };
    process.env.JOBS_PROXY_SECRET = "s".repeat(32);
    const res = await middleware(new Request("https://jobs.gettdc.pk/sitemap.xml", { headers: { "x-real-ip": "203.0.113.4" } }), {}, f);
    delete process.env.JOBS_PROXY_SECRET;
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/application\/xml/);
    expect(await res.text()).toContain(`/jobs/${JOB_ID}`);
    expect(seen[0].url).toBe("https://the-deft-crew-production.up.railway.app/api/jobs-web/sitemap");
    expect(seen[0].init.headers["x-tdc-jobs-proxy"]).toBe("s".repeat(32));
  });
  test("server down or the site off: still a valid sitemap of the fixed pages", async () => {
    for (const f of [async () => { throw new Error("down"); }, async () => ({ ok: false, status: 404, json: async () => ({}) })]) {
      const res = await middleware(new Request("https://jobs.gettdc.pk/sitemap.xml"), {}, f);
      const t = await res.text();
      expect(res.status).toBe(200);
      expect(t.match(/<url>/g).length).toBe(STATIC_PAGES.length);
    }
  });
});

describe("title, description, canonical, Open Graph, Twitter", () => {
  test("index.html has every default tag", () => {
    const html = read("index.html");
    for (const t of ['<link rel="canonical" href="https://jobs.gettdc.pk/" />', 'property="og:title"', 'property="og:description"', 'property="og:url"', 'property="og:image" content="https://jobs.gettdc.pk/tdc.png"', 'property="og:type"', 'property="og:site_name"', 'name="twitter:card" content="summary"', 'name="twitter:title"', 'name="twitter:description"', 'name="twitter:image"', 'name="description"', 'name="robots" content="index, follow"']) expect(html).toContain(t);
    expect(fs.existsSync(path.join(ROOT, "public", "tdc.png"))).toBe(true);
  });
  test("canonical URLs: the site's origin, no query, no trailing slash", () => {
    expect(canonicalUrl("/jobs?city=lahore")).toBe("https://jobs.gettdc.pk/jobs");
    expect(canonicalUrl("/about/")).toBe("https://jobs.gettdc.pk/about");
    expect(canonicalUrl("/")).toBe("https://jobs.gettdc.pk/");
    expect(canonicalUrl("")).toBe("https://jobs.gettdc.pk/");
  });
  test("only https images; long descriptions cut; noindex", () => {
    expect(seoFor({ image: "javascript:alert(1)" }).image).toBe("https://jobs.gettdc.pk/tdc.png");
    expect(seoFor({ description: "x".repeat(400) }).description.length).toBe(200);
    expect(seoFor({ noindex: true }).robots).toBe("noindex, nofollow");
  });
  test("seoHead escapes what a job's text could hold", () => {
    const h = seoHead(seoFor({ title: 'A "quoted" <b>role</b>', description: "x & y" }));
    expect(h).toContain("A &quot;quoted&quot; &lt;b&gt;role&lt;/b&gt; · tdc");
    expect(h).toContain("x &amp; y");
    expect(h).not.toContain("<b>");
  });

  const pages = [
    ["/jobs", /^jobs · tdc$/, /Jobs for students/],
    ["/jobs?kind=internship", /^internships · tdc$/, /internships for students/i],
    ["/about", /^about tdc jobs · tdc$/, /What tdc jobs is/],
    ["/scholarships", /^scholarships and study abroad · tdc$/, /Scholarships/],
    ["/signup", /^sign up in the tdc app · tdc$/, /Create your tdc account/],
  ];
  test.each(pages)("%s: its own title, description, canonical and share tags", async (url, title, desc) => {
    mockFetch({ "GET /jobs-web/me": [200, { user: null }], "GET /jobs-web/jobs": [200, { jobs: [], total: 0, page: 1, totalPages: 0, counts: { all: 0, easyApply: 0 } }], "GET /admin/exchange/all": [200, []], "GET *": [200, {}] });
    renderAt(url, <Route path="*" element={<App />} />, {});
    await waitFor(() => expect(document.title).toMatch(title));
    expect(meta('meta[name="description"]')).toMatch(desc);
    expect(meta('meta[property="og:title"]')).toBe(document.title);
    expect(meta('meta[name="twitter:title"]')).toBe(document.title);
    expect(meta('meta[property="og:description"]')).toBe(meta('meta[name="description"]'));
    expect(document.head.querySelector('link[rel="canonical"]').getAttribute("href")).toBe(meta('meta[property="og:url"]'));
    expect(meta('meta[name="robots"]')).toBe("index, follow");
  });
  test("a job page: the job's title, company and city in the description, the company logo as the image", async () => {
    mockFetch({ "GET /jobs-web/me": [200, { user: null }], [`GET /jobs-web/jobs/${JOB_ID}`]: [200, { job }], "GET *": [200, {}] });
    renderAt(`/jobs/${JOB_ID}`, <Route path="*" element={<App />} />, {});
    await waitFor(() => expect(document.title).toBe("Data Analyst at Hire Co · tdc"));
    expect(meta('meta[name="description"]')).toMatch(/^Hire Co · Karachi · Full-time\. Work with/);
    expect(meta('meta[property="og:image"]')).toBe("https://res.cloudinary.com/x/logo.png");
    expect(meta('meta[property="og:type"]')).toBe("article");
  });
  test.each(["/login", "/forgot-password", "/nothing-here"])("%s is noindex", async (url) => {
    mockFetch({ "GET /jobs-web/me": [200, { user: null }], "GET *": [200, {}] });
    renderAt(url, <Route path="*" element={<App />} />, {});
    await waitFor(() => expect(meta('meta[name="robots"]')).toBe("noindex, nofollow"));
  });
});

describe("link previews (middleware on /jobs/:id and /companies/:slug)", () => {
  const INDEX = read("index.html");
  const site = (answers) => async (url) => {
    if (String(url).endsWith("/index.html")) return { ok: true, status: 200, text: async () => INDEX };
    const hit = Object.entries(answers).find(([k]) => String(url).includes(k));
    if (!hit) throw new Error("down");
    const [status, body] = hit[1];
    return { ok: status === 200, status, json: async () => body };
  };
  test("a job: its tags in the HTML, once each; the page still boots the app", async () => {
    const res = await middleware(new Request(`https://jobs.gettdc.pk/jobs/${JOB_ID}`), {}, site({ [`/api/jobs-web/jobs/${JOB_ID}`]: [200, { job }] }));
    const html = await res.text();
    expect(res.headers.get("content-type")).toMatch(/text\/html/);
    expect(html).toContain("<title>Data Analyst at Hire Co · tdc</title>");
    expect(html).toContain(`<link rel="canonical" href="https://jobs.gettdc.pk/jobs/${JOB_ID}" />`);
    expect(html).toContain('<meta property="og:image" content="https://res.cloudinary.com/x/logo.png" />');
    expect(html).toContain("Work with &lt;data&gt; &amp; reports.");
    expect(html.match(/<title>/g).length).toBe(1);
    expect(html.match(/property="og:title"/g).length).toBe(1);
    expect(html).toContain('<div id="root"></div>');
  });
  test("a company page", async () => {
    const res = await middleware(new Request("https://jobs.gettdc.pk/companies/hire-co"), {}, site({ "/api/jobs-web/companies/hire-co": [200, { company: { name: "Hire Co", slug: "hire-co", logo: "" }, jobs: [] }] }));
    const html = await res.text();
    expect(html).toContain("<title>Hire Co · tdc</title>");
    expect(html).toContain("Open jobs and internships at Hire Co on tdc.");
  });
  test("a gone job: noindex; the server down: the default tags (the page always loads)", async () => {
    let html = await (await middleware(new Request(`https://jobs.gettdc.pk/jobs/${JOB_ID}`), {}, site({ "/api/jobs-web/jobs/": [404, { code: "JOB_NOT_FOUND" }] }))).text();
    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />');
    html = await (await middleware(new Request(`https://jobs.gettdc.pk/jobs/${JOB_ID}`), {}, site({}))).text();
    expect(html).toBe(INDEX);
  });
  test("withSeo leaves HTML without the default block as it is", () => {
    expect(withSeo("<html><head></head></html>", seoFor({}))).toBe("<html><head></head></html>");
  });
});

describe("every API call goes through the site's /api (the forwarder adds JOBS_PROXY_SECRET)", () => {
  test("no server address, no secret and no env value in the site's code", () => {
    const src = files(path.join(ROOT, "src")).filter((f) => /\.(jsx?|tsx?)$/.test(f));
    for (const f of src) {
      const t = fs.readFileSync(f, "utf8");
      expect(t, f).not.toMatch(/railway\.app|x-tdc-jobs-proxy|import\.meta\.env|process\.env/); // the secret's NAME may be shown (/health), never a value
      expect(t.replace(/fetch\(path,/g, ""), f).not.toMatch(/fetch\((?!`\/api)/);
    }
  });
  test("vercel.json keeps the /api fallback and the SPA rewrite; the secret is never in the repo", () => {
    const v = JSON.parse(read("vercel.json"));
    expect(v.rewrites[0].source).toBe("/api/:path*");
    expect(JSON.stringify(v)).not.toMatch(/JOBS_PROXY_SECRET|x-tdc-jobs-proxy/);
  });
});

describe("/health", () => {
  const stub = (health, files = {}) => vi.stubGlobal("fetch", vi.fn(async (url) => {
    const u = String(url);
    if (u.startsWith("/api/jobs-web/health")) return health ? { ok: true, status: 200, json: async () => health } : { ok: false, status: 503, json: async () => ({}) };
    if (u.startsWith("/api/jobs-web/me")) return { ok: true, status: 200, json: async () => ({ user: null }) };
    if (u in files) return { ok: true, status: 200, text: async () => files[u] };
    return { ok: false, status: 404, text: async () => "", json: async () => ({}) };
  }));
  const good = { "/robots.txt": read("public/robots.txt").replace(/\r/g, ""), "/sitemap.xml": sitemapXml(null) };
  test("all ready: every line ok", async () => {
    stub({ ok: true, siteOn: true, viaProxy: true }, good);
    renderAt("/health", <Route path="*" element={<App />} />, {});
    expect(await screen.findByText("everything is ready.")).toBeTruthy();
    expect([...document.querySelectorAll("[data-check]")].map((e) => e.dataset.state)).toEqual(["ok", "ok", "ok", "ok", "ok", "ok"]);
    expect(meta('meta[name="robots"]')).toBe("noindex, nofollow");
  });
  test("flag off and no secret: says what to set, by name only", async () => {
    stub({ ok: true, siteOn: false, viaProxy: false }, good);
    renderAt("/health", <Route path="*" element={<App />} />, {});
    expect(await screen.findByText("something needs attention.")).toBeTruthy();
    expect(document.querySelector('[data-check="flag"]').textContent).toMatch(/turn on jobsSiteV1/);
    expect(document.querySelector('[data-check="proxy"]').textContent).toMatch(/same JOBS_PROXY_SECRET on Vercel and Railway/);
  });
  test("server unreachable, no sitemap: those lines are bad", async () => {
    stub(null, { "/robots.txt": good["/robots.txt"] });
    renderAt("/health", <Route path="*" element={<App />} />, {});
    expect(await screen.findByText("something needs attention.")).toBeTruthy();
    expect(document.querySelector('[data-check="server"]').dataset.state).toBe("bad");
    expect(document.querySelector('[data-check="robots"]').dataset.state).toBe("ok");
    expect(document.querySelector('[data-check="sitemap"]').dataset.state).toBe("bad");
  });
});
