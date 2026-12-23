import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { jobsApi } from "../api";
import JobCard, { CompanyMark } from "../components/JobCard";
import { Loading } from "../components/Status";
import useTitle from "../lib/useTitle";

export default function Company() {
  const { slug } = useParams();
  const [data, setData] = useState(undefined);
  useTitle(data?.company?.name || "company", { description: data?.company ? `Open jobs and internships at ${data.company.name} on tdc.` : undefined, image: data?.company?.logo || undefined });
  useEffect(() => {
    let live = true;
    setData(undefined);
    jobsApi.company(slug).then((r) => live && setData(r)).catch(() => live && setData(null));
    return () => { live = false; };
  }, [slug]);
  if (data === undefined) return <Loading />;
  if (!data) return <div className="empty-page"><h1>no open jobs from this company</h1><Link className="btn btn-dark" to="/jobs">see all jobs</Link></div>;
  const { company, jobs } = data;
  return (
    <>
      <header className="job-head">
        <CompanyMark company={company} size={72} />
        <div>
          <h1>{company.name}</h1>
          <p className="muted">{jobs.length} open {jobs.length === 1 ? "role" : "roles"}{company.website && <> · <a href={company.website} target="_blank" rel="noopener noreferrer nofollow">website</a></>}</p>
        </div>
      </header>
      <div className="list">{jobs.map((j) => <JobCard key={j.id} job={j} />)}</div>
    </>
  );
}
