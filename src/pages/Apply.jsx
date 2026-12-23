// Apply (signed in): 1. the resume (a tdc resume or a PDF) and a few details, 2. review exactly what the company will
// see, 3. send. The server runs the app's own apply step; the application shows in the app too.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { jobsApi } from "../api";
import { useAuth } from "../auth";
import { ErrorNote, Loading } from "../components/Status";
import useTitle from "../lib/useTitle";

const MIN_NOTE = 20;

export default function Apply() {
  const { id } = useParams();
  const { user } = useAuth();
  const [job, setJob] = useState(undefined);
  const [resumes, setResumes] = useState(null);
  const [maxMb, setMaxMb] = useState(10);
  const [loadError, setLoadError] = useState(null);
  const [source, setSource] = useState(""); // a resume id, or "file"
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const [phone, setPhone] = useState(user?.phone || "");
  const [city, setCity] = useState(user?.city || "");
  const [note, setNote] = useState("");
  const [step, setStep] = useState("form");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useTitle(job ? `apply: ${job.title}` : "apply", { noindex: true });

  useEffect(() => {
    Promise.all([jobsApi.one(id), jobsApi.resumes(), jobsApi.config().catch(() => ({ maxUploadMb: 10 }))])
      .then(([j, r, c]) => {
        setJob(j.job);
        setResumes(r.resumes);
        setMaxMb(c.maxUploadMb || 10);
        if (r.resumes.length) setSource(r.resumes[0].id); else setSource("file");
      })
      .catch((e) => { setLoadError(e); setJob(null); });
  }, [id]);

  if (job === undefined) return <Loading />;
  if (!job) return <div className="empty-page"><h1>this job isn't available</h1><ErrorNote error={loadError} /><Link className="btn btn-dark" to="/jobs">see open jobs</Link></div>;
  if (job.external) return <div className="narrow application-panel"><h1>{job.title}</h1><p>this job takes applications on the company's own site.</p>{job.applyUrl && <a className="btn btn-dark" href={job.applyUrl} target="_blank" rel="noopener noreferrer nofollow">Apply on company site</a>}</div>;
  if (job.status !== "open") return <div className="narrow application-panel"><h1>{job.title}</h1><p className="note">this job is closed.</p></div>;

  const resume = resumes?.find((r) => r.id === source);
  const pickFile = (f) => {
    setFileError("");
    setFile(null);
    if (!f) return;
    if (f.type && f.type !== "application/pdf" && !/\.pdf$/i.test(f.name)) return setFileError("upload your resume as a PDF.");
    if (f.size > maxMb * 1024 * 1024) return setFileError(`the PDF can be up to ${maxMb} MB.`);
    setFile(f);
  };
  const ready = phone.trim() && note.trim().length >= MIN_NOTE && (source === "file" ? !!file : !!resume);
  const send = async () => {
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.append("phone", phone.trim());
    form.append("city", city.trim());
    form.append("coverLetter", note.trim());
    if (source === "file") form.append("resume", file, file.name);
    else form.append("tdcResumeId", source);
    try { await jobsApi.apply(job.id, form); setStep("done"); } catch (e) { setError(e); } finally { setBusy(false); }
  };

  if (step === "done") return (
    <div className="narrow center application-panel">
      <h1>sent ✓</h1>
      <p className="lead">your application for {job.title} at {job.company.name} is in. you'll see every update here and in the tdc app.</p>
      <Link className="btn btn-dark" to="/applications">my applications</Link>
    </div>
  );

  if (step === "review") return (
    <div className="narrow application-panel">
      <h1>check before you send</h1>
      <section className="card review" aria-labelledby="sees">
        <h2 id="sees">what {job.company.name} will see</h2>
        <dl>
          <dt>name</dt><dd>{user?.name}</dd>
          <dt>email</dt><dd>{user?.email}</dd>
          <dt>phone</dt><dd>{phone}</dd>
          {city && <><dt>city</dt><dd>{city}</dd></>}
          <dt>resume</dt><dd>{source === "file" ? file?.name : `your tdc resume “${resume?.name}” (as it is now)`}</dd>
          <dt>note</dt><dd className="pre">{note}</dd>
        </dl>
        <p className="muted small">only {job.company.name} sees this, for this job. your name and email come from your tdc account.</p>
      </section>
      <ErrorNote error={error} />
      <div className="row"><button className="btn btn-dark" onClick={send} disabled={busy}>{busy ? "sending…" : "send application"}</button><button type="button" className="btn btn-line" onClick={() => setStep("form")} disabled={busy}>edit</button></div>
    </div>
  );

  return (
    <div className="narrow application-panel">
      <h1>apply: {job.title}</h1>
      <p className="muted">{job.company.name} · {job.location}</p>
      <form className="card form" onSubmit={(e) => { e.preventDefault(); if (ready) setStep("review"); }}>
        <fieldset>
          <legend>your resume</legend>
          {resumes === null ? <Loading /> : resumes.map((r) => (
            <label key={r.id} className="check"><input type="radio" name="resume" checked={source === r.id} onChange={() => setSource(r.id)} /> my tdc resume: {r.name}{r.title ? ` (${r.title})` : ""}</label>
          ))}
          <label className="check"><input type="radio" name="resume" checked={source === "file"} onChange={() => setSource("file")} /> upload a PDF</label>
          {source === "file" && (
            <div className="file">
              <input type="file" accept="application/pdf,.pdf" aria-label="resume PDF" onChange={(e) => pickFile(e.target.files?.[0])} />
              <p className="muted small">PDF only, up to {maxMb} MB.</p>
              {fileError && <p className="note note-error" role="alert">{fileError}</p>}
            </div>
          )}
          {resumes?.length === 0 && <p className="muted small">no tdc resume yet? make one in the tdc app, or upload a PDF.</p>}
        </fieldset>
        <label>phone<input type="tel" autoComplete="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label>city (optional)<input autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} /></label>
        <label>a short note to {job.company.name}<textarea rows={5} maxLength={4000} required value={note} onChange={(e) => setNote(e.target.value)} placeholder="why you're a good fit for this role" /></label>
        <p className="muted small">{note.trim().length < MIN_NOTE ? `at least ${MIN_NOTE} characters` : "looks good"}</p>
        <button className="btn btn-dark btn-block" disabled={!ready}>review</button>
      </form>
    </div>
  );
}
