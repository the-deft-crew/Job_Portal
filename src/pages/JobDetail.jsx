import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { jobsApi } from "../api";
import { useAuth } from "../auth";
import { CompanyMark, Tags } from "../components/JobCard";
import GetAppBanner from "../components/GetAppBanner";
import { ErrorNote, Loading } from "../components/Status";
import { ago, dateText } from "../lib/format";
import { jobPostingJsonLd } from "../lib/jsonld";
import useTitle from "../lib/useTitle";
import { jobDescription } from "../lib/seo";

const REASONS = [["scam", "it's a scam"], ["asks_for_money", "they ask for money"], ["fake", "the company or job is fake"], ["wrong_details", "wrong details"], ["offensive", "offensive"], ["other", "something else"]];

function Report({ jobId }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [state, setState] = useState({ busy: false, done: false, error: null });
  if (state.done) return <p className="muted small" role="status">thanks. we'll look at this job.</p>;
  if (!open) return <button type="button" className="linkish small" onClick={() => setOpen(true)}>report this job</button>;
  const send = async (e) => {
    e.preventDefault();
    setState({ busy: true, done: false, error: null });
    try { await jobsApi.report(jobId, reason, note); setState({ busy: false, done: true, error: null }); } catch (err) { setState({ busy: false, done: false, error: err }); }
  };
  return (
    <form className="card report" onSubmit={send}>
      <fieldset>
        <legend>what's wrong with this job?</legend>
        {REASONS.map(([v, l]) => <label key={v} className="check"><input type="radio" name="reason" value={v} checked={reason === v} onChange={() => setReason(v)} /> {l}</label>)}
      </fieldset>
      <label>anything to add? (optional)<textarea value={note} maxLength={500} rows={3} onChange={(e) => setNote(e.target.value)} /></label>
      <ErrorNote error={state.error} />
      <div className="row"><button className="btn btn-dark btn-sm" disabled={!reason || state.busy}>{state.busy ? "sending…" : "send report"}</button><button type="button" className="linkish" onClick={() => setOpen(false)}>cancel</button></div>
    </form>
  );
}

function List({ title, items }) {
  if (!items?.length) return null;
  return <section><h2>{title}</h2><ul className="bullets">{items.map((x, i) => <li key={i}>{x}</li>)}</ul></section>;
}

export default function JobDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [job, setJob] = useState(undefined);
  const [error, setError] = useState(null);
  useTitle(job ? `${job.title} at ${job.company?.name || "a company"}` : "job", { description: job ? jobDescription(job) : undefined, image: job?.company?.logo || undefined, type: job ? "article" : "website", noindex: job === null });
  useEffect(() => {
    let live = true;
    setJob(undefined);
    jobsApi.one(id).then((r) => live && setJob(r.job)).catch((e) => { if (!live) return; setJob(null); setError(e); });
    return () => { live = false; };
  }, [id]);
  // JobPosting for Google (open jobs that apply on tdc only)
  useEffect(() => {
    const data = job && jobPostingJsonLd(job, window.location.href);
    if (!data) return undefined;
    const el = document.createElement("script");
    el.type = "application/ld+json";
    el.dataset.jobposting = job.id;
    el.textContent = JSON.stringify(data);
    document.head.appendChild(el);
    return () => el.remove();
  }, [job]);

  if (job === undefined) return <Loading />;
  if (!job) return (
    <div className="empty-page">
      <h1>this job isn't available</h1>
      <p className="muted">{error?.status === 404 ? "it may have been filled or taken down." : error?.message}</p>
      <Link className="btn btn-dark" to="/jobs">see open jobs</Link>
    </div>
  );
  const closed = job.status !== "open";
  const applyTo = `/jobs/${job.id}/apply`;
  return (
    <article className="job">
      <GetAppBanner />
      <header className="job-head">
        <CompanyMark company={job.company} size={64} />
        <div>
          <h1>{job.title}</h1>
          <p className="muted"><Link to={`/companies/${job.company.slug}`}>{job.company.name}</Link> · {job.location} · posted {ago(job.postedAt)}</p>
          <Tags job={job} />
        </div>
      </header>
      <div className="job-grid">
        <div className="job-body">
          {closed && <p className="note" role="status">this job is closed: it no longer takes applications.</p>}
          <section><h2>about the role</h2><p className="pre">{job.description}</p></section>
          <List title="responsibilities" items={job.responsibilities} />
          <List title="requirements" items={job.requirements} />
          <List title="benefits" items={job.benefits} />
          {job.skills?.length > 0 && <section><h2>skills</h2><ul className="tags">{job.skills.map((s) => <li key={s}>{s}</li>)}</ul></section>}
        </div>
        <aside className="card job-side">
          <dl>
            {job.salary && <><dt>pay</dt><dd>{job.salary}</dd></>}
            <dt>type</dt><dd>{job.type}{job.remote ? " · remote" : job.locationType ? ` · ${job.locationType.toLowerCase()}` : ""}</dd>
            <dt>experience</dt><dd>{job.experienceLevel}</dd>
            {job.deadline && <><dt>apply by</dt><dd>{dateText(job.deadline)}</dd></>}
          </dl>
          {closed ? null : job.external ? (
            job.applyUrl ? <a className="btn btn-dark btn-block" href={job.applyUrl} target="_blank" rel="noopener noreferrer nofollow">Apply on company site</a> : <p className="muted small">apply on the company's own site.</p>
          ) : user ? (
            <Link className="btn btn-dark btn-block" to={applyTo}>apply now</Link>
          ) : (
            <>
              <Link className="btn btn-dark btn-block" to={`/login?next=${encodeURIComponent(applyTo)}`}>log in to apply</Link>
              <p className="muted small center">no account? <Link to="/signup">sign up in the tdc app</Link></p>
            </>
          )}
          <Report jobId={job.id} />
        </aside>
      </div>
    </article>
  );
}
