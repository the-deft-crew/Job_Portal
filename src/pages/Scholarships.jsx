import { useEffect, useState } from "react";
import { ErrorNote, Loading } from "../components/Status";
import { scholarshipsApi } from "../api";
import useTitle from "../lib/useTitle";

const pageSize = 12;
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

function displayDate(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  const iso = /^(\d{4}-\d{2}-\d{2})(?:T|$)/.exec(text);
  if (iso) {
    const date = new Date(iso[1] + "T00:00:00Z");
    return Number.isFinite(+date) && date.toISOString().slice(0, 10) === iso[1] ? dateFormat.format(date) : "";
  }
  if (!/^\d+(?:\.\d+)?$/.test(text) || /^(19|20|21)\d{2}$/.test(text)) return text;
  const number = Number(text);
  if (number >= 1e12 && number < 1e13) return dateFormat.format(number);
  if (number >= 1e9 && number < 1e10) return dateFormat.format(number * 1000);
  if (number >= 1 && number <= 2958465) return dateFormat.format(Date.UTC(1899, 11, 30) + Math.floor(number) * 86400000);
  return "";
}

function applicationUrl(value) {
  const text = String(value ?? "").trim();
  if (!text || /[\s\\]/.test(text) || text.startsWith("/")) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : "https://" + text);
    return ["https:", "http:"].includes(url.protocol) && url.hostname && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function ScholarshipCard({ program }) {
  const award = program.scholarship?.active === false ? null : program.scholarship;
  const url = applicationUrl(program.link);
  const dates = [
    ["Applications open", displayDate(program.appStart)],
    ["Application deadline", displayDate(program.deadline)],
    ["Scholarship deadline", displayDate(award?.deadline)],
  ].filter(([, value]) => value);

  return (
    <article className="card scholarship-card">
      <header>
        <h2>{program.title}</h2>
        <p>{[program.university, program.location].filter(Boolean).join(" · ")}</p>
      </header>
      <ul className="tags" aria-label="Programme details">
        {program.degree && <li>{program.degree}</li>}
        {program.duration && <li>{program.duration}</li>}
        {award?.name && <li className="tag-yellow">{award.name}</li>}
      </ul>
      {dates.length > 0 && <dl className="scholarship-dates">
        {dates.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>}
      {(program.requirements?.length > 0 || award?.requirements?.length > 0 || award?.amount || award?.description) && (
        <details>
          <summary>Requirements and funding</summary>
          {program.requirements?.length > 0 && <><h3>Programme requirements</h3><ul>{program.requirements.map((item, index) => <li key={index}>{item}</li>)}</ul></>}
          {award?.amount && <p>Funding: {[award.amount, award.currency].filter(Boolean).join(" ")}</p>}
          {award?.description && <p className="pre">{award.description}</p>}
          {award?.requirements?.length > 0 && <><h3>Scholarship requirements</h3><ul>{award.requirements.map((item, index) => <li key={index}>{item}</li>)}</ul></>}
        </details>
      )}
      <footer>
        {url ? <a className="btn btn-dark btn-sm" href={url} target="_blank" rel="noopener noreferrer nofollow">Visit programme website <span aria-hidden="true">↗</span></a>
          : <small className="muted">Programme website unavailable</small>}
      </footer>
    </article>
  );
}

export default function Scholarships() {
  useTitle("scholarships and study abroad", { description: "Scholarships and study-abroad options for students in Pakistan, from the tdc app." });
  const [state, setState] = useState({ programs: null, error: null });
  const [attempt, setAttempt] = useState(0);
  const [filters, setFilters] = useState({ q: "", degree: "", destination: "" });
  const [limit, setLimit] = useState(pageSize);

  useEffect(() => {
    const controller = new AbortController();
    scholarshipsApi.list(controller.signal).then((programs) => {
      if (!controller.signal.aborted) setState({ programs: programs.filter((p) => p.active !== false), error: null });
    }).catch((error) => {
      if (!controller.signal.aborted) setState({ programs: null, error });
    });
    return () => controller.abort();
  }, [attempt]);

  function updateFilters(next) {
    setFilters(next);
    setLimit(pageSize);
  }

  const programs = state.programs || [];
  const options = (field) => [...new Set(programs.map((p) => p[field]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const search = filters.q.trim().toLowerCase();
  const visible = programs.filter((p) =>
    (!filters.degree || p.degree === filters.degree) &&
    (!filters.destination || p.location === filters.destination) &&
    [p.title, p.university, p.location, p.scholarship?.active !== false && p.scholarship?.name]
      .filter(Boolean).join(" ").toLowerCase().includes(search)
  );

  return (
    <div className="scholarships-page">
      <header className="listing-intro">
        <h1 className="page-title">Scholarships and study abroad</h1>
        <p>Explore international programmes, check application dates, and find funding opportunities.</p>
      </header>
      {state.error ? (
        <div><ErrorNote>We couldn't load scholarships. Please try again.</ErrorNote>
          <button className="btn btn-line btn-sm" onClick={() => { setState({ programs: null, error: null }); setAttempt(attempt + 1); }}>Retry</button>
        </div>
      ) : !state.programs ? <Loading label="Loading scholarships..." /> : (
        <>
          <form role="search" className="filters scholarship-filters" onSubmit={(event) => event.preventDefault()}>
            <label>Search scholarships<input type="search" value={filters.q} onChange={(event) => updateFilters({ ...filters, q: event.target.value })} placeholder="Programme, university, or scholarship" /></label>
            <label>Degree<select value={filters.degree} onChange={(event) => updateFilters({ ...filters, degree: event.target.value })}>
              <option value="">All degrees</option>
              {options("degree").map((degree) => <option key={degree}>{degree}</option>)}
            </select></label>
            <label>Destination<select value={filters.destination} onChange={(event) => updateFilters({ ...filters, destination: event.target.value })}>
              <option value="">All destinations</option>
              {options("location").map((location) => <option key={location}>{location}</option>)}
            </select></label>
          </form>
          <p className="muted count" role="status">{visible.length} {visible.length === 1 ? "programme" : "programmes"}</p>
          {visible.length ? <div className="scholarships-grid">
            {visible.slice(0, limit).map((program) => <ScholarshipCard key={program._id} program={program} />)}
          </div> : <p className="empty">{programs.length ? "No programmes match these filters." : "No programmes are listed right now."}</p>}
          {limit < visible.length && <button className="btn btn-line more" onClick={() => setLimit(limit + pageSize)}>Show more</button>}
        </>
      )}
    </div>
  );
}
