// fix/jobs-site-launch: /health — is the site ready? Each line yes or no, never a value (no secret, no address).
//   site served (this page loaded), server reachable, jobs site switched on (jobsSiteV1), the forwarder's secret
//   matches the server's (JOBS_PROXY_SECRET on Vercel = on Railway), robots.txt and sitemap.xml served.
import { useCallback, useEffect, useState } from "react";
import { jobsApi } from "../api";
import useTitle from "../lib/useTitle";

const WAIT = { state: "wait", text: "checking…" };

async function fileCheck(path, test) {
  try {
    const r = await fetch(path, { cache: "no-store" });
    const t = await r.text();
    return r.ok && test(t) ? { state: "ok", text: "served" } : { state: "bad", text: `not served as expected (${r.status})` };
  } catch { return { state: "bad", text: "can't load it" }; }
}

export async function runHealth() {
  const out = { site: { state: "ok", text: "this page loaded" } };
  try {
    const h = await jobsApi.health();
    out.server = { state: "ok", text: "the tdc server answered" };
    out.flag = h.siteOn ? { state: "ok", text: "on" } : { state: "bad", text: "off: turn on jobsSiteV1 on the server" };
    out.proxy = h.viaProxy ? { state: "ok", text: "the secret matches" } : { state: "bad", text: "not trusted: set the same JOBS_PROXY_SECRET on Vercel and Railway, then redeploy" };
  } catch (e) {
    const off = e?.status === 404;
    out.server = off ? { state: "bad", text: "the server has no /health yet (deploy the server)" } : { state: "bad", text: "can't reach the tdc server" };
    out.flag = { state: "bad", text: "unknown" };
    out.proxy = { state: "bad", text: "unknown" };
  }
  out.robots = await fileCheck("/robots.txt", (t) => /Sitemap:\s*https:\/\/jobs\.gettdc\.pk\/sitemap\.xml/.test(t));
  out.sitemap = await fileCheck("/sitemap.xml", (t) => /<urlset[\s>]/.test(t) && /<loc>https:\/\/jobs\.gettdc\.pk\/<\/loc>/.test(t));
  return out;
}

const LINES = [["site", "jobs site"], ["server", "tdc server"], ["flag", "jobs site switched on (jobsSiteV1)"], ["proxy", "forwarder secret (JOBS_PROXY_SECRET)"], ["robots", "robots.txt"], ["sitemap", "sitemap.xml"]];

export default function Health() {
  useTitle("site health", { noindex: true });
  const [res, setRes] = useState(null);
  const run = useCallback(() => { setRes(null); runHealth().then(setRes); }, []);
  useEffect(() => { run(); }, [run]);
  const all = res && LINES.every(([k]) => res[k]?.state === "ok");
  return (
    <div className="page narrow">
      <h1>site health</h1>
      <p className="muted" role="status">{!res ? "checking…" : all ? "everything is ready." : "something needs attention."}</p>
      <ul className="health-list">
        {LINES.map(([k, label]) => {
          const r = res?.[k] || WAIT;
          return (
            <li key={k} data-check={k} data-state={r.state}>
              <span aria-hidden="true">{r.state === "ok" ? "✓" : r.state === "bad" ? "✕" : "…"}</span>{" "}
              <strong>{label}</strong>: {r.text}
            </li>
          );
        })}
      </ul>
      <button type="button" className="btn" onClick={run} disabled={!res}>check again</button>
    </div>
  );
}
