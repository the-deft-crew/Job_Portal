import { Link } from "react-router-dom";
import { PARTNER_PORTAL } from "../api";
import useTitle from "../lib/useTitle";

export default function About() {
  useTitle("about tdc jobs", { description: "What tdc jobs is: jobs and internships for students in Pakistan, the same ones as the tdc app, with easy apply." });

  return (
    <div className="jobs-about">
      <section className="about-hero" aria-labelledby="about-title">
        <div>
          <h1 id="about-title">Find your first <span className="hl">opportunity.</span></h1>
          <p className="lead">Explore jobs and internships for students and fresh graduates in Pakistan. Search by city, field, or work arrangement to find a role that fits.</p>
          <div className="row">
            <Link className="btn btn-dark" to="/jobs">Browse all jobs</Link>
            <Link className="btn btn-line" to="/jobs?kind=internship">Explore internships</Link>
          </div>
        </div>
        <div className="about-paths">
          <Link to="/jobs?kind=job"><strong>Jobs</strong><span>Browse open roles</span><span className="about-arrow" aria-hidden="true">&rarr;</span></Link>
          <Link to="/jobs?kind=internship"><strong>Internships</strong><span>Find hands-on experience</span><span className="about-arrow" aria-hidden="true">&rarr;</span></Link>
          <Link to="/jobs?remote=1"><strong>Remote roles</strong><span>See jobs you can do remotely</span><span className="about-arrow" aria-hidden="true">&rarr;</span></Link>
        </div>
      </section>

      <section aria-labelledby="application-guide">
        <h2 id="application-guide">How to apply</h2>
        <div className="about-steps">
          <article className="card">
            <h3>Find a role</h3>
            <p>Browse without an account. Check the requirements, location, and application deadline on the listing.</p>
          </article>
          <article className="card">
            <h3>Send your application</h3>
            <p>For roles that accept applications on tdc, log in with your student account and use your tdc resume or upload a PDF. External listings link to the company application site.</p>
          </article>
          <article className="card">
            <h3>Track your progress</h3>
            <p>Open My applications to see the status of applications you submitted through tdc.</p>
            <Link to="/applications">My applications</Link>
          </article>
        </div>
      </section>

      <section className="about-actions" aria-label="Student accounts and employers">
        <article className="card">
          <h2>New to tdc?</h2>
          <p>Create your student account in the tdc app, then use the same email and password here.</p>
          <Link to="/signup">Get the tdc app</Link>
        </article>
        <article className="card">
          <h2>Hiring students or graduates?</h2>
          <p>Use the employer portal to post a role and manage applications.</p>
          <a href={PARTNER_PORTAL}>Open the partner portal</a>
        </article>
      </section>
    </div>
  );
}
