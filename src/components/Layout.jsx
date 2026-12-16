import { useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import { PARTNER_PORTAL, STORE } from "../api";
import SuspendedNotice from "./Suspended";

function Logo({ onClick }) {
  return (
    <Link to="/" className="site-brand" aria-label="tdc home" onClick={onClick}>
      <span className="site-brand-mark" aria-hidden="true">tdc<span>.</span></span>
    </Link>
  );
}

function SiteHeader({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const menuButton = useRef(null);
  const close = () => setOpen(false);

  function closeOnEscape(event) {
    if (event.key !== "Escape" || !open) return;
    close();
    menuButton.current?.focus();
  }

  return (
    <header className="top" onKeyDown={closeOnEscape}>
      <div className="wrap top-row">
        <Logo onClick={close} />
        <button type="button" ref={menuButton} className="top-toggle btn btn-line btn-sm"
          aria-expanded={open} aria-controls="main-navigation" onClick={() => setOpen(!open)}>
          <span>{open ? "Close" : "Menu"}</span>
          <span className="menu-symbol" data-open={open} aria-hidden="true" />
        </button>
        <nav className="top-nav" id="main-navigation" aria-label="main" data-open={open}>
          <div className="top-links">
            <NavLink to="/" end onClick={close}>Home</NavLink>
            <NavLink to="/jobs" onClick={close}>Jobs</NavLink>
            <NavLink to="/scholarships" onClick={close}>Scholarships</NavLink>
            <NavLink to="/events" onClick={close}>Events</NavLink>
            <NavLink to="/brands" onClick={close}>Brands</NavLink>
            <NavLink to="/about" onClick={close}>About</NavLink>
            {user && <NavLink to="/applications" onClick={close}>My applications</NavLink>}
          </div>
          <div className="top-actions">
            <a className="btn btn-line btn-sm" href={PARTNER_PORTAL}>For employers <span aria-hidden="true">&nearr;</span></a>
            {user ? (
              <button type="button" className="btn btn-dark btn-sm" onClick={() => { close(); onLogout(); }}>Log out</button>
            ) : (
              <>
                <NavLink to="/login" className="btn btn-line btn-sm" onClick={close}>Log in</NavLink>
                <NavLink to="/signup" className="btn btn-yellow btn-sm" onClick={close}>Sign up</NavLink>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot-grid">
          <div className="foot-brand">
            <Logo />
            <p>Student opportunities, events, and partner brands across Pakistan.</p>
          </div>
          <nav className="foot-links" aria-label="Explore tdc">
            <h2>Explore</h2>
            <Link to="/jobs">Browse jobs</Link>
            <Link to="/jobs?kind=internship">Internships</Link>
            <Link to="/scholarships">Scholarships</Link>
            <Link to="/events">Events</Link>
            <Link to="/brands">Brands</Link>
          </nav>
          <nav className="foot-links" aria-label="Student resources">
            <h2>For students</h2>
            <Link to="/about">Application guide</Link>
            <Link to="/signup">Create a student account</Link>
            <a href={STORE.app}>Download the tdc app <span aria-hidden="true">&nearr;</span></a>
          </nav>
          <nav className="foot-links" aria-label="Employer resources">
            <h2>For employers</h2>
            <a href={PARTNER_PORTAL}>Post a job</a>
          </nav>
        </div>
        <div className="foot-base">
          <span>&copy; {new Date().getFullYear()} tdc.</span>
          <div className="foot-base-links">
            <a href="https://gettdc.pk">Visit gettdc.pk <span aria-hidden="true">&nearr;</span></a>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default function Layout() {
  const { user, logout, suspension } = useAuth();
  const nav = useNavigate();
  const location = useLocation();

  return (
    <div className="app">
      <a className="skip" href="#main">Skip to content</a>
      <SiteHeader key={location.pathname} user={user} onLogout={async () => { await logout(); nav("/"); }} />
      <main id="main" className="wrap main" tabIndex={-1}>
        {/* feat/account-suspension: the log-in page shows it itself */}
        {location.pathname !== "/login" && <SuspendedNotice suspension={suspension} />}
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
