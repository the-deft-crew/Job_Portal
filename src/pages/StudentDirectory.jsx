import { useEffect, useState } from "react";
import { api, STORE } from "../api";
import { CompanyMark } from "../components/JobCard";
import { ErrorNote, Loading } from "../components/Status";
import useTitle from "../lib/useTitle";

const directory = {
  events: { label: "Events", endpoint: "/events/feed", intro: "Browse upcoming public events. Use the tdc app to register and access tickets." },
  brands: { label: "Brands", endpoint: "/brands", intro: "Discover approved tdc partners. Use the app to check eligible offers and redeem discounts." },
};
const pageSize = 18;
const dateFormat = new Intl.DateTimeFormat("en-PK", { dateStyle: "medium", timeZone: "Asia/Karachi" });

function eventDate(value) {
  if (/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value || "")) {
    const date = new Date(value);
    if (Number.isFinite(+date)) return dateFormat.format(date);
  }
  return value;
}

function cityNames(item) {
  return item.cities?.length ? item.cities : item.city ? [item.city] : [];
}

export default function StudentDirectory({ kind }) {
  const { label, endpoint, intro } = directory[kind];
  const events = kind === "events";
  useTitle(label, { description: intro });
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ items: [], pages: 1, loading: true, error: false });
  const [city, setCity] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [visibleBrands, setVisibleBrands] = useState(pageSize);

  useEffect(() => {
    const controller = new AbortController();
    const query = events ? "?" + new URLSearchParams({ page, limit: pageSize }) : "";
    api(endpoint + query, { signal: controller.signal }).then((data) => {
      const items = events ? data?.events : data;
      if (!Array.isArray(items)) throw new Error("Invalid directory response");
      if (!controller.signal.aborted) setState({ items, pages: data?.pagination?.pages ?? 1, loading: false, error: false });
    }).catch(() => {
      if (!controller.signal.aborted) setState({ items: [], pages: 1, loading: false, error: true });
    });
    return () => controller.abort();
  }, [endpoint, events, page, attempt]);

  function changePage(next) {
    setState((previous) => ({ ...previous, loading: true }));
    setPage(next);
  }

  const cities = [...new Set(state.items.flatMap(cityNames))].sort((a, b) => a.localeCompare(b));
  const matching = state.items.filter((item) => !city || cityNames(item).includes(city));
  const visible = events ? matching : matching.slice(0, visibleBrands);

  return (
    <div className="scholarships-page">
      <header className="listing-intro"><h1 className="page-title">{label}</h1><p>{intro}</p></header>
      {!events && cities.length > 0 && <label className="directory-filter">City
        <select value={city} onChange={(event) => { setCity(event.target.value); setVisibleBrands(pageSize); }}>
          <option value="">All cities</option>
          {cities.map((name) => <option key={name}>{name}</option>)}
        </select>
      </label>}
      {state.loading ? <Loading label={`Loading ${label.toLowerCase()}...`} /> : state.error ? (
        <div><ErrorNote>We couldn't load {label.toLowerCase()}.</ErrorNote>
          <button className="btn btn-line btn-sm" onClick={() => {
            setState((previous) => ({ ...previous, loading: true }));
            setAttempt(attempt + 1);
          }}>Retry</button></div>
      ) : (
        <>
          {visible.length ? <div className="scholarships-grid">
            {visible.map((item) => (
              <article className={`card scholarship-card directory-card ${events ? "event-card" : "brand-card"}`} key={item._id}>
                {events && /^https?:\/\//i.test(item.image || "") && (
                  <img className="event-cover" src={item.image} alt="" loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} />
                )}
                {!events && <CompanyMark company={item} size={38} />}
                <div className="directory-card-body">
                  <h2>{events ? item.title : item.name}</h2>
                  <p className="muted small">{[events ? item.type : item.category, ...cityNames(item)].filter(Boolean).join(" / ")}</p>
                  {events && <><p>{[eventDate(item.date), item.location].filter(Boolean).join(" · ")}</p>
                    {item.description && <details><summary>Event details</summary><p className="pre">{item.description}</p></details>}</>}
                </div>
              </article>
            ))}
          </div> : <p className="empty">No {label.toLowerCase()} found.</p>}
          {events && state.pages > 1 && <nav className="row directory-pagination" aria-label="Event pages">
            <button className="btn btn-line btn-sm" disabled={page <= 1} onClick={() => changePage(page - 1)}>Previous</button>
            <span>Page {page} of {state.pages}</span>
            <button className="btn btn-line btn-sm" disabled={page >= state.pages} onClick={() => changePage(page + 1)}>Next</button>
          </nav>}
          {!events && matching.length > visibleBrands && <button className="btn btn-line more" onClick={() => setVisibleBrands(visibleBrands + pageSize)}>Show more</button>}
          <div><a className="btn btn-dark btn-sm" href={STORE.app}>Get the tdc app</a></div>
        </>
      )}
    </div>
  );
}
