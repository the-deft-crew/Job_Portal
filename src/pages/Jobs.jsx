// The list with filters; every filter lives in the URL (shareable, back button works)
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { jobsApi } from "../api";
import JobCard from "../components/JobCard";
import GetAppBanner from "../components/GetAppBanner";
import { ErrorNote, Loading } from "../components/Status";
import { CATEGORIES, POSTED } from "../lib/format";
import useTitle from "../lib/useTitle";

const KEYS = ["q", "city", "kind", "category", "remote", "paid", "posted", "apply"];
// the two tabs (feat/jobs-near-me): all jobs | easy apply (applied to on tdc with the tdc resume); apply=easy in the URL
const TABS = [["", "all jobs", "all"], ["easy", "easy apply", "easyApply"]];

export default function Jobs() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => Object.fromEntries(KEYS.map((k) => [k, params.get(k) || ""])), [params]);
  useTitle(filters.kind === "internship" ? "internships" : "jobs", { description: filters.kind === "internship" ? "Paid and unpaid internships for students across Pakistan: Karachi, Lahore, Islamabad and remote." : "Jobs for students and fresh graduates across Pakistan: full-time, part-time and remote, with easy apply." });
  const [facets, setFacets] = useState(null);
  const [state, setState] = useState({ jobs: null, total: 0, page: 1, totalPages: 1, error: null, more: false });
  const [counts, setCounts] = useState(null); // { all, easyApply } for the same filters
  const [q, setQ] = useState(filters.q);
  useEffect(() => setQ(filters.q), [filters.q]);
  useEffect(() => { jobsApi.facets().then(setFacets).catch(() => {}); }, []);
  useEffect(() => {
    const ctl = new AbortController();
    const query = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
    setState((s) => ({ ...s, jobs: null, error: null }));
    jobsApi.list({ ...query, limit: 20, counts: 1 }, ctl.signal)
      .then((r) => {
        setState({ jobs: r.jobs, total: r.total, page: r.page, totalPages: r.totalPages, error: null, more: false });
        setCounts(r.counts && Number.isFinite(r.counts.all) && Number.isFinite(r.counts.easyApply) ? r.counts : null);
      })
      .catch((e) => e?.name !== "AbortError" && setState((s) => ({ ...s, jobs: [], error: e })));
    return () => ctl.abort();
  }, [filters]);
  const set = (k, v) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v); else p.delete(k);
    setParams(p);
  };
  const more = async () => {
    setState((s) => ({ ...s, more: true }));
    try {
      const query = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
      const r = await jobsApi.list({ ...query, limit: 20, page: state.page + 1 });
      setState((s) => ({ ...s, jobs: [...s.jobs, ...r.jobs], page: r.page, totalPages: r.totalPages, more: false }));
    } catch (e) {
      setState((s) => ({ ...s, error: e, more: false }));
    }
  };
  const active = KEYS.some((k) => filters[k]);
  return (
    <>
      <GetAppBanner />
      <header className="listing-intro">
        <h1 className="page-title">{filters.kind === "internship" ? "internships" : filters.kind === "job" ? "jobs" : "jobs and internships"}</h1>
        <p>Search by role, city, or work arrangement.</p>
      </header>
      <div className="tabs" role="tablist" aria-label="which jobs">
        {TABS.map(([value, label, key]) => {
          const on = (filters.apply === "easy" ? "easy" : "") === value;
          return (
            <button key={label} type="button" role="tab" aria-selected={on} className={on ? "tab on" : "tab"} onClick={() => !on && set("apply", value)}>
              {label}{counts ? ` (${counts[key]})` : ""}
            </button>
          );
        })}
      </div>
      <form className="filters" onSubmit={(e) => { e.preventDefault(); set("q", q.trim()); }} aria-label="filters">
        <div className="f-search">
          <label className="sr" htmlFor="fq">search</label>
          <input id="fq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="title, skill or company" />
          <button className="btn btn-dark btn-sm" type="submit">search</button>
        </div>
        <label>city
          <select value={filters.city} onChange={(e) => set("city", e.target.value)}>
            <option value="">all cities</option>
            {(facets?.cities || []).map((c) => <option key={c.value} value={c.value}>{c.label} ({c.count})</option>)}
          </select>
        </label>
        <label>type
          <select value={filters.kind} onChange={(e) => set("kind", e.target.value)}>
            <option value="">jobs and internships</option>
            <option value="internship">internships</option>
            <option value="job">jobs</option>
          </select>
        </label>
        <label>category
          <select value={filters.category} onChange={(e) => set("category", e.target.value)}>
            <option value="">any</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label>posted
          <select value={filters.posted} onChange={(e) => set("posted", e.target.value)}>
            <option value="">any time</option>
            {POSTED.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </label>
        <label className="check"><input type="checkbox" checked={filters.remote === "1"} onChange={(e) => set("remote", e.target.checked ? "1" : "")} /> remote</label>
        <label className="check"><input type="checkbox" checked={filters.paid === "1"} onChange={(e) => set("paid", e.target.checked ? "1" : "")} /> paid</label>
        {active && <button type="button" className="linkish" onClick={() => setParams(new URLSearchParams())}>clear filters</button>}
      </form>
      <ErrorNote error={state.error} />
      {state.jobs === null ? <Loading /> : (
        <>
          <p className="muted count" role="status">{state.total} {state.total === 1 ? "role" : "roles"}</p>
          {state.jobs.length ? <div className="list">{state.jobs.map((j) => <JobCard key={j.id} job={j} />)}</div> : <p className="empty">nothing matches these filters. try fewer.</p>}
          {state.page < state.totalPages && <button type="button" className="btn btn-line more" onClick={more} disabled={state.more}>{state.more ? "loading…" : "show more"}</button>}
        </>
      )}
    </>
  );
}
