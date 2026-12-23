import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { jobsApi } from "../api";
import { CompanyMark } from "../components/JobCard";
import { ErrorNote, Loading } from "../components/Status";
import { dateText, STATUS_TONE } from "../lib/format";
import useTitle from "../lib/useTitle";

export default function MyApplications() {
  useTitle("my applications", { noindex: true });
  const [apps, setApps] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { jobsApi.myApplications().then((r) => setApps(r.applications)).catch((e) => { setError(e); setApps([]); }); }, []);
  return (
    <>
      <header className="listing-intro applications-intro">
        <h1 className="page-title">My applications</h1>
        <p>Track your submitted applications and upcoming interviews.</p>
      </header>
      <ErrorNote error={error} />
      {apps === null ? <Loading /> : apps.length === 0 ? (
        <div className="empty"><p>you haven't applied yet.</p><Link className="btn btn-dark" to="/jobs">find a job</Link></div>
      ) : (
        <ul className="list plain">
          {apps.map((a) => (
            <li key={a.id} className="card job-card application-card">
              <CompanyMark company={{ name: a.job?.company, logo: a.job?.logo }} />
              <div className="job-card-body">
                <h3>{a.job && !a.job.removed ? <Link to={`/jobs/${a.job.id}`}>{a.job.title}</Link> : a.job?.title || "a removed job"}</h3>
                <p className="muted">{a.job?.company} · applied {dateText(a.appliedAt)}</p>
                {a.interviewDate && <p className="small">interview: {dateText(a.interviewDate)}</p>}
              </div>
              <span className={`pill pill-${STATUS_TONE[a.status] || "sand"}`}>{a.statusLabel}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
