import { describe, expect, test } from "vitest";
import middleware, { config, forwardHeaders, jobsCookie, upstreamUrl } from "../middleware.js";

const req = (url, headers = {}, init = {}) => new Request(url, { headers, ...init });

describe("the /api forwarder (Vercel middleware)", () => {
  test("/api, plus (fix/jobs-site-launch) the sitemap and the job / company pages", () => expect(config.matcher).toEqual(["/api/:path*", "/sitemap.xml", "/jobs/:id", "/companies/:slug"]));
  test("the secret and the visitor's address, only with a secret set and a real address", () => {
    const r = req("https://jobs.gettdc.pk/api/jobs-web/me", { "x-real-ip": "203.0.113.9", cookie: "a=1; tdc_jobs=tok; b=2", origin: "https://jobs.gettdc.pk", "x-tdc-jobs": "1", authorization: "Bearer x", "x-tdc-jobs-proxy": "spoofed" });
    const h = forwardHeaders(r, { JOBS_PROXY_SECRET: "s".repeat(32) });
    expect(h["x-tdc-jobs-proxy"]).toBe("s".repeat(32));
    expect(h["x-tdc-visitor-ip"]).toBe("203.0.113.9");
    expect(h.cookie).toBe("tdc_jobs=tok");
    expect(h.origin).toBe("https://jobs.gettdc.pk");
    expect(h["x-tdc-jobs"]).toBe("1");
    expect(h.authorization).toBeUndefined();
    expect(forwardHeaders(r, {})["x-tdc-jobs-proxy"]).toBeUndefined();
    expect(forwardHeaders(req("https://j/api/x", { "x-real-ip": "not an ip" }), { JOBS_PROXY_SECRET: "s".repeat(32) })["x-tdc-jobs-proxy"]).toBeUndefined();
  });
  test("only the tdc_jobs cookie", () => {
    expect(jobsCookie("other=1; tdc_jobs=abc")).toBe("tdc_jobs=abc");
    expect(jobsCookie("other=1")).toBe("");
  });
  test("the same path and query on the server (production by default, JOBS_API_ORIGIN for staging)", () => {
    const r = req("https://jobs.gettdc.pk/api/jobs-web/jobs?city=lahore&paid=1");
    expect(upstreamUrl(r)).toBe("https://the-deft-crew-production.up.railway.app/api/jobs-web/jobs?city=lahore&paid=1");
    expect(upstreamUrl(r, { JOBS_API_ORIGIN: "https://tdc-server-staging.up.railway.app/" })).toBe("https://tdc-server-staging.up.railway.app/api/jobs-web/jobs?city=lahore&paid=1");
  });
  test("the server's answer comes back as is (status, body, Set-Cookie)", async () => {
    const seen = [];
    const fake = async (url, init) => { seen.push({ url, init }); return new Response('{"ok":true}', { status: 201, headers: { "set-cookie": "tdc_jobs=t; Path=/api/jobs-web; HttpOnly", "content-type": "application/json" } }); };
    const res = await middleware(req("https://jobs.gettdc.pk/api/jobs-web/login", { "content-type": "application/json" }, { method: "POST", body: '{"email":"a"}' }), {}, fake);
    expect(res.status).toBe(201);
    expect(res.headers.get("set-cookie")).toMatch(/^tdc_jobs=t/);
    expect(await res.json()).toEqual({ ok: true });
    expect(seen[0].init.method).toBe("POST");
    expect(seen[0].init.redirect).toBe("manual");
  });
});
