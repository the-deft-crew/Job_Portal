import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { jobsApi, PARTNER_PORTAL } from "../api";
import JobCard from "../components/JobCard";
import { ErrorNote, Loading } from "../components/Status";
import useTitle from "../lib/useTitle";

export default function Home() {
  useTitle("");
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [facets, setFacets] = useState(null);
  const [latest, setLatest] = useState(null);
  const [latestError, setLatestError] = useState(null);
  useEffect(() => {
    let active = true;
    const ctl = new AbortController();
    jobsApi.facets().then((data) => { if (active) setFacets(data); }).catch(() => {});
    jobsApi.list({ limit: 6 }, ctl.signal)
      .then(({ jobs }) => { if (active) setLatest(jobs); })
      .catch((error) => { if (active) setLatestError(error); });
    return () => {
      active = false;
      ctl.abort();
    };
  }, []);

  function search(event) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (city) params.set("city", city);
    nav({ pathname: "/jobs", search: params.toString() });
  }

  const quickLinks = [
    { label: "Internships", to: "/jobs?kind=internship", detail: "Get hands-on experience", count: facets?.internships },
    { label: "Remote roles", to: "/jobs?remote=1", detail: "Find work you can do remotely", count: facets?.remote },
    { label: "Paid roles", to: "/jobs?paid=1", detail: "Browse listings marked as paid" },
  ];

  return (
    <div className="jobs-home">
      <section className="home-hero" aria-labelledby="home-heading">
        <div className="home-intro">
          <h1 id="home-heading">Find your next <span>opportunity.</span></h1>
          <p className="lead">Find jobs, scholarships, events, and student brands across Pakistan.</p>
          <form className="home-search" onSubmit={search} role="search" aria-label="Search jobs and internships">
            <label htmlFor="q">Role or company
              <input id="q" type="search" value={q} onChange={(event) => setQ(event.target.value)} placeholder="Title, skill or company" />
            </label>
            <label htmlFor="city">City
              <select id="city" value={city} onChange={(event) => setCity(event.target.value)}>
                <option value="">Any city</option>
                {(facets?.cities || []).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <button className="btn btn-yellow" type="submit">Search <span aria-hidden="true">&rarr;</span></button>
          </form>
          {facets?.cities?.length > 0 && (
            <nav className="home-cities" aria-label="Browse by city">
              {facets.cities.slice(0, 4).map(({ value, label }) => (
                <Link key={value} to={`/jobs?city=${encodeURIComponent(value)}`}>{label}</Link>
              ))}
            </nav>
          )}
        </div>
        <aside className="home-explore" aria-labelledby="explore-heading">
          <h2 id="explore-heading">Browse jobs by type</h2>
          {Number.isFinite(facets?.total) && <p className="home-count">{facets.total.toLocaleString("en-PK")} {facets.total === 1 ? "open role" : "open roles"}</p>}
          <ul>
            {quickLinks.map(({ label, to, detail, count }) => (
              <li key={to}>
                <Link to={to}>
                  <span><strong>{label}</strong><small>{detail}</small></span>
                  <span className="home-link-end">
                    {Number.isFinite(count) && <span className="home-link-count">{count.toLocaleString("en-PK")}</span>}
                    <span aria-hidden="true">&rarr;</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </section>

      <nav className="hub-links" aria-label="Explore student opportunities">
        <Link to="/jobs"><strong>Jobs and internships <span aria-hidden="true">↗</span></strong><span>Find your next role</span></Link>
        <Link to="/scholarships"><strong>Scholarships <span aria-hidden="true">↗</span></strong><span>Explore study and funding options</span></Link>
        <Link to="/events"><strong>Events <span aria-hidden="true">↗</span></strong><span>See upcoming public events</span></Link>
        <Link to="/brands"><strong>Brands <span aria-hidden="true">↗</span></strong><span>Discover tdc partners</span></Link>
      </nav>

      <section className="home-latest" aria-labelledby="latest">
        <div className="row-between home-section-head">
          <h2 id="latest">Latest opportunities</h2>
          <Link className="btn btn-line btn-sm" to="/jobs">Browse all <span aria-hidden="true">&rarr;</span></Link>
        </div>
        {latestError ? <ErrorNote>We couldn’t load the latest listings. Open Jobs to try again.</ErrorNote>
          : latest === null ? <Loading label="Loading opportunities…" />
          : latest.length ? <div className="home-list">{latest.map((job) => <JobCard key={job.id} job={job} />)}</div>
          : <p className="card muted">No open listings right now. Check back soon.</p>}
      </section>

      <section className="home-banner home-banner-student" aria-labelledby="home-scholarships">
        <div>
          <h2 id="home-scholarships">Scholarships and study abroad</h2>
          <p>Browse international programmes, funding options, and application deadlines.</p>
        </div>
        <Link className="btn btn-dark btn-sm" to="/scholarships">Explore scholarships <span aria-hidden="true">&rarr;</span></Link>
      </section>

      <section className="home-guide" aria-labelledby="home-guide-title">
        <div className="row-between home-section-head">
          <h2 id="home-guide-title">How to apply</h2>
          <Link to="/about">Read the application guide</Link>
        </div>
        <ol className="home-steps">
          <li><h3>Find a role</h3><p>Search by role, city, or work arrangement. Check the requirements and deadline.</p></li>
          <li><h3>Send your application</h3><p>Use your tdc resume or upload a PDF for roles that accept applications on tdc.</p></li>
          <li><h3>Track your progress</h3><p>See updates for applications you submitted through tdc under My applications.</p></li>
        </ol>
      </section>

      <div className="home-next">
        <section className="home-banner home-banner-student">
          <div>
            <h2>New to tdc?</h2>
            <p>Create your student account in the app, then use it to apply here.</p>
          </div>
          <Link className="btn btn-dark btn-sm" to="/signup">Get the app <span aria-hidden="true">&rarr;</span></Link>
        </section>
        <section className="home-banner home-banner-employer">
          <div>
            <h2>Hiring early-career talent?</h2>
            <p>Post jobs and internships and manage applications in the employer portal.</p>
          </div>
          <a className="btn btn-line btn-sm" href={PARTNER_PORTAL}>Post a job <span aria-hidden="true">↗</span></a>
        </section>
      </div>
    </div>
  );
}
