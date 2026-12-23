// fix/jobs-site-launch: one title, description, canonical URL and Open Graph / Twitter card per page.
// The page sets them as it shows (useTitle → applySeo). Link previews (WhatsApp, Facebook, X, LinkedIn) don't run
// JavaScript: for a job or a company page middleware.js writes the same tags into the HTML it serves (seoHead).
export const SITE = "https://jobs.gettdc.pk";
export const SITE_NAME = "tdc jobs";
export const DEFAULT_TITLE = "tdc · student opportunities in Pakistan";
export const DEFAULT_DESCRIPTION = "Jobs, internships, scholarships, events and student brands across Pakistan. Apply with your tdc resume.";
export const DEFAULT_IMAGE = `${SITE}/tdc.png`;

const clip = (s, n = 200) => { const t = String(s || "").replace(/\s+/g, " ").trim(); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };

/** the canonical URL of a path: the site's origin, no query, no trailing slash (but "/") */
export function canonicalUrl(path = "/") {
  const p = String(path || "/").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  return `${SITE}${p.startsWith("/") ? p : `/${p}`}`;
}

/** the full set of tags for a page: { title, description, url, image, type, robots } */
export function seoFor({ title, description, path = "/", image, type = "website", noindex = false } = {}) {
  return {
    title: title ? `${title} · tdc` : DEFAULT_TITLE,
    description: clip(description || DEFAULT_DESCRIPTION),
    url: canonicalUrl(path),
    image: /^https:\/\//.test(String(image || "")) ? image : DEFAULT_IMAGE,
    type,
    robots: noindex ? "noindex, nofollow" : "index, follow",
  };
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** the <head> tags as HTML (for middleware.js); the same names applySeo sets */
export function seoHead(s) {
  return [
    `<title>${esc(s.title)}</title>`,
    `<meta name="description" content="${esc(s.description)}" />`,
    `<meta name="robots" content="${esc(s.robots)}" />`,
    `<link rel="canonical" href="${esc(s.url)}" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:type" content="${esc(s.type)}" />`,
    `<meta property="og:title" content="${esc(s.title)}" />`,
    `<meta property="og:description" content="${esc(s.description)}" />`,
    `<meta property="og:url" content="${esc(s.url)}" />`,
    `<meta property="og:image" content="${esc(s.image)}" />`,
    `<meta name="twitter:card" content="summary" />`,
    `<meta name="twitter:title" content="${esc(s.title)}" />`,
    `<meta name="twitter:description" content="${esc(s.description)}" />`,
    `<meta name="twitter:image" content="${esc(s.image)}" />`,
  ].join("\n    ");
}

function setMeta(attr, key, value) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) { el = document.createElement("meta"); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute("content", value);
}

/** set the page's tags in the document (in the browser) */
export function applySeo(opts) {
  const s = seoFor(opts);
  document.title = s.title;
  setMeta("name", "description", s.description);
  setMeta("name", "robots", s.robots);
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) { link = document.createElement("link"); link.setAttribute("rel", "canonical"); document.head.appendChild(link); }
  link.setAttribute("href", s.url);
  setMeta("property", "og:site_name", SITE_NAME);
  setMeta("property", "og:type", s.type);
  setMeta("property", "og:title", s.title);
  setMeta("property", "og:description", s.description);
  setMeta("property", "og:url", s.url);
  setMeta("property", "og:image", s.image);
  setMeta("name", "twitter:card", "summary");
  setMeta("name", "twitter:title", s.title);
  setMeta("name", "twitter:description", s.description);
  setMeta("name", "twitter:image", s.image);
  return s;
}

/** a job's share text: "Company · City · type" + the start of its description */
export function jobDescription(job) {
  if (!job) return "";
  const city = job.remote ? "Remote" : job.city ? job.city[0].toUpperCase() + job.city.slice(1) : job.location;
  const bits = [job.company?.name, city, job.type].filter(Boolean).join(" · ");
  return clip(`${bits}. ${job.description || ""}`, 200);
}

/** what robots.txt and sitemap.xml leave out: signed-in and form pages */
export const PRIVATE_PATHS = ["/login", "/forgot-password", "/applications", "/health"];
/** the pages sitemap.xml lists besides jobs and companies */
export const STATIC_PAGES = ["/", "/jobs", "/jobs?kind=internship", "/scholarships", "/events", "/brands", "/about", "/signup"];
