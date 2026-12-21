import { describe, expect, test } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import App from "../src/App";
import Apply from "../src/pages/Apply";
import JobDetail from "../src/pages/JobDetail";
import Jobs from "../src/pages/Jobs";
import Login, { safeNext } from "../src/pages/Login";
import MyApplications from "../src/pages/MyApplications";
import SignupInApp from "../src/pages/SignupInApp";
import { platformOf } from "../src/lib/device";
import { jobPostingJsonLd } from "../src/lib/jsonld";
import { mockFetch, renderAt, Route } from "./helpers";

const job = (o = {}) => ({ id: "j1", title: "Data Analyst", company: { name: "Hire Co", slug: "hire-co", logo: "", website: "https://hireco.pk" }, location: "Karachi, Pakistan", city: "karachi", remote: false, locationType: "On-site", type: "Full-time", kind: "job", category: "Technology", salary: "60,000 PKR", salaryMin: 60000, salaryMax: 90000, currency: "PKR", paid: "paid", experienceLevel: "Entry Level", skills: ["Excel"], postedAt: "2026-12-08T00:00:00Z", deadline: "2027-01-08T00:00:00Z", status: "open", external: false, applyUrl: "", description: "Do things.", requirements: ["Excel"], responsibilities: [], benefits: [], ...o });
const SANA = { id: "u1", name: "Sana Student", email: "sana@x.pk", phone: "0300", city: "Karachi" };

test("the public guide is reachable and Jobs is the single listings link in the header", () => {
  renderAt("/about", <Route path="*" element={<App />} />, { user: null });
  expect(screen.getByRole("heading", { name: "Find your first opportunity." })).toBeInTheDocument();
  const nav = screen.getByRole("navigation", { name: "main" });
  expect(nav.querySelector('a[href="/jobs"]')).toHaveTextContent("Jobs");
  expect(nav.querySelector('a[href="/jobs?kind=internship"]')).toBeNull();
  expect(screen.getByRole("link", { name: "Explore internships" })).toHaveAttribute("href", "/jobs?kind=internship");
  expect(screen.getByRole("link", { name: "My applications" })).toHaveAttribute("href", "/applications");
});

test("the site menu exposes its open state and closes with Escape", () => {
  renderAt("/about", <Route path="*" element={<App />} />, { user: null });
  const menu = screen.getByRole("button", { name: "Menu" });
  fireEvent.click(menu);
  expect(menu).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("navigation", { name: "main" })).toHaveAttribute("data-open", "true");
  fireEvent.keyDown(menu, { key: "Escape" });
  expect(menu).toHaveAttribute("aria-expanded", "false");
  expect(menu).toHaveFocus();
  expect(screen.getByRole("navigation", { name: "Student resources" })).toBeInTheDocument();
});

test("the public homepage shows live listings and sends search filters to Jobs", async () => {
  const calls = mockFetch({
    "GET /jobs-web/jobs": [200, { jobs: [job()], total: 1, page: 1, totalPages: 1 }],
    "GET /jobs-web/facets": [200, { total: 1, internships: 0, remote: 0, cities: [{ value: "karachi", label: "Karachi" }] }],
  });
  renderAt("/", <Route path="*" element={<App />} />, { user: null });
  expect(await screen.findByRole("link", { name: "Data Analyst" })).toHaveAttribute("href", "/jobs/j1");
  expect(await screen.findByRole("link", { name: "Karachi" })).toHaveAttribute("href", "/jobs?city=karachi");
  fireEvent.change(screen.getByLabelText("Role or company"), { target: { value: "  Data analyst  " } });
  fireEvent.change(screen.getByLabelText("City"), { target: { value: "karachi" } });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  await waitFor(() => {
    expect(calls.some(({ search }) => {
      const params = new URLSearchParams(search);
      return params.get("q") === "Data analyst" && params.get("city") === "karachi";
    })).toBe(true);
  });
});

describe("sign up in the app", () => {
  test("a computer: the QR code (made in the page, for go.gettdc.pk) and both stores, the exact text", async () => {
    renderAt("/signup", <Route path="/signup" element={<SignupInApp platform="desktop" />} />, { user: null });
    expect(screen.getByText("Create your account in the app, then log in here with the same email and password.")).toBeInTheDocument();
    const qr = await screen.findByAltText(/QR code: open go\.gettdc\.pk/);
    expect(qr.getAttribute("src")).toMatch(/^data:image\/png;base64,/);
    expect(screen.getByText(/Google Play/).closest("a").href).toMatch(/com\.aqkhan110\.tdc/);
    expect(screen.getByText(/App Store/).closest("a").href).toMatch(/id6765877675/);
  });
  test("an Android phone: Google Play only, no QR", () => {
    renderAt("/signup", <Route path="/signup" element={<SignupInApp platform="android" />} />, { user: null });
    expect(screen.getByText(/Google Play/)).toBeInTheDocument();
    expect(screen.queryByText(/App Store/)).toBeNull();
    expect(screen.queryByAltText(/QR code/)).toBeNull();
  });
  test("an iPhone: the App Store only", () => {
    renderAt("/signup", <Route path="/signup" element={<SignupInApp platform="ios" />} />, { user: null });
    expect(screen.getByText(/App Store/)).toBeInTheDocument();
    expect(screen.queryByText(/Google Play/)).toBeNull();
  });
  test("platformOf", () => {
    expect(platformOf("Mozilla/5.0 (Linux; Android 14; Pixel 8)")).toBe("android");
    expect(platformOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe("ios");
    expect(platformOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("desktop");
  });
});

describe("log in", () => {
  test("an employer's account: 'Please use the partner portal' with the link", async () => {
    mockFetch({ "POST /jobs-web/login": [403, { code: "PARTNER_ACCOUNT", message: "Please use the partner portal", url: "https://gettdc.pk/login" }] });
    renderAt("/login", <Route path="/login" element={<Login />} />, { user: null });
    fireEvent.change(screen.getByLabelText("email"), { target: { value: "hr@hireco.pk" } });
    fireEvent.change(screen.getByLabelText("password"), { target: { value: "pw" } });
    fireEvent.click(screen.getByRole("button", { name: "log in" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Please use the partner portal");
    expect(alert.querySelector("a").href).toBe("https://gettdc.pk/login");
  });
  test("sign up opens the app screen; forgot password is there", () => {
    renderAt("/login", <Route path="/login" element={<Login />} />, { user: null });
    expect(screen.getByRole("link", { name: "sign up" })).toHaveAttribute("href", "/signup");
    expect(screen.getByRole("link", { name: "forgot password?" })).toHaveAttribute("href", "/forgot-password");
  });
  test("after logging in, only a path on this site", () => {
    expect(safeNext("/jobs/j1/apply")).toBe("/jobs/j1/apply");
    expect(safeNext("//evil.example")).toBe("/jobs");
    expect(safeNext("https://evil.example")).toBe("/jobs");
  });
});

describe("a job page", () => {
  test("an imported job: 'Apply on company site' links out; no JobPosting data", async () => {
    mockFetch({ "GET /jobs-web/jobs/j1": [200, { job: job({ external: true, applyUrl: "https://pk.indeed.com/viewjob?jk=1" }) }] });
    renderAt("/jobs/j1", <Route path="/jobs/:id" element={<JobDetail />} />, { user: null });
    const a = await screen.findByRole("link", { name: "Apply on company site" });
    expect(a).toHaveAttribute("href", "https://pk.indeed.com/viewjob?jk=1");
    expect(a).toHaveAttribute("target", "_blank");
    expect(a.getAttribute("rel")).toMatch(/noopener/);
    expect(document.querySelector("script[type='application/ld+json']")).toBeNull();
  });
  test("a tdc job, signed out: log in to apply; the get-the-app banner (dismissible); JobPosting for Google", async () => {
    mockFetch({ "GET /jobs-web/jobs/j1": [200, { job: job() }] });
    renderAt("/jobs/j1", <Route path="/jobs/:id" element={<JobDetail />} />, { user: null });
    expect(await screen.findByRole("link", { name: "log in to apply" })).toHaveAttribute("href", "/login?next=%2Fjobs%2Fj1%2Fapply");
    const script = await waitFor(() => {
      const node = document.querySelector("script[type='application/ld+json']");
      expect(node).toBeInTheDocument();
      return node;
    });
    const ld = JSON.parse(script.textContent);
    expect(ld["@type"]).toBe("JobPosting");
    expect(ld.hiringOrganization.name).toBe("Hire Co");
    expect(ld.jobLocation.address.addressLocality).toBe("Karachi");
    fireEvent.click(screen.getByRole("button", { name: "close" }));
    expect(screen.queryByLabelText("get the tdc app")).toBeNull();
    expect(localStorage.getItem("tdc_jobs_app_banner_closed")).toBe("1");
  });
  test("a closed job: says so, no apply button, no JobPosting", async () => {
    mockFetch({ "GET /jobs-web/jobs/j1": [200, { job: job({ status: "closed" }) }] });
    renderAt("/jobs/j1", <Route path="/jobs/:id" element={<JobDetail />} />, { user: SANA });
    expect(await screen.findByText(/this job is closed/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /apply/ })).toBeNull();
    expect(jobPostingJsonLd(job({ status: "closed" }))).toBeNull();
  });
  test("remote jobs are TELECOMMUTE in Pakistan; internships INTERN", () => {
    const ld = jobPostingJsonLd(job({ remote: true, type: "Internship" }), "https://jobs.gettdc.pk/jobs/j1");
    expect(ld.jobLocationType).toBe("TELECOMMUTE");
    expect(ld.applicantLocationRequirements.name).toBe("Pakistan");
    expect(ld.employmentType).toBe("INTERN");
  });
});

describe("the list", () => {
  test("filters from the URL go to the server", async () => {
    const calls = mockFetch({ "GET /jobs-web/jobs": [200, { jobs: [job()], total: 1, page: 1, totalPages: 1 }], "GET /jobs-web/facets": [200, { cities: [{ value: "lahore", label: "Lahore", count: 2 }] }] });
    renderAt("/jobs?city=lahore&kind=internship&paid=1&remote=1&posted=7&category=Design", <Route path="/jobs" element={<Jobs />} />, { user: null });
    await screen.findByText("Data Analyst");
    const list = calls.find((c) => c.path === "/api/jobs-web/jobs");
    const p = new URLSearchParams(list.search);
    expect(Object.fromEntries(p)).toMatchObject({ city: "lahore", kind: "internship", paid: "1", remote: "1", posted: "7", category: "Design" });
    expect(screen.getByText("1 role")).toBeInTheDocument();
  });

  test("tabs: all jobs | easy apply with counts; easy apply sends apply=easy (feat/jobs-near-me)", async () => {
    const calls = mockFetch({ "GET /jobs-web/jobs": [200, { jobs: [job()], total: 1, page: 1, totalPages: 1, counts: { all: 12, easyApply: 5 } }], "GET /jobs-web/facets": [200, { cities: [{ value: "lahore", label: "Lahore", count: 2 }] }] });
    renderAt("/jobs?city=lahore", <Route path="/jobs" element={<Jobs />} />, { user: null });
    const all = await screen.findByRole("tab", { name: "all jobs (12)" });
    const easy = screen.getByRole("tab", { name: "easy apply (5)" });
    expect(all).toHaveAttribute("aria-selected", "true");
    expect(easy).toHaveAttribute("aria-selected", "false");
    const first = new URLSearchParams(calls.find((c) => c.path === "/api/jobs-web/jobs").search);
    expect(first.get("counts")).toBe("1");
    expect(first.get("apply")).toBeNull();
    expect(screen.getByRole("option", { name: "all cities" })).toBeInTheDocument();
    fireEvent.click(easy);
    await waitFor(() => expect(calls.filter((c) => c.path === "/api/jobs-web/jobs").length).toBe(2));
    const second = new URLSearchParams(calls.filter((c) => c.path === "/api/jobs-web/jobs")[1].search);
    expect(Object.fromEntries(second)).toMatchObject({ apply: "easy", city: "lahore", counts: "1" });
    expect(await screen.findByRole("tab", { name: "easy apply (5)" })).toHaveAttribute("aria-selected", "true");
  });

  test("tabs: an older server without counts → plain tab names", async () => {
    mockFetch({ "GET /jobs-web/jobs": [200, { jobs: [job()], total: 1, page: 1, totalPages: 1 }], "GET /jobs-web/facets": [200, { cities: [] }] });
    renderAt("/jobs", <Route path="/jobs" element={<Jobs />} />, { user: null });
    expect(await screen.findByRole("tab", { name: "all jobs" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "easy apply" })).toBeInTheDocument();
  });
});

describe("apply", () => {
  const routes = (extra = {}) => ({
    "GET /jobs-web/jobs/j1": [200, { job: job() }],
    "GET /jobs-web/resumes": [200, { resumes: [{ id: "r1", name: "Sana – Analyst", title: "Analyst", primary: true }] }],
    "GET /jobs-web/config": [200, { maxUploadMb: 4 }],
    ...extra,
  });
  test("the tdc resume: review says exactly what the company will see, then sends it", async () => {
    const calls = mockFetch(routes({ "POST /jobs-web/apply/j1": [201, { message: "ok" }] }));
    renderAt("/jobs/j1/apply", <Route path="/jobs/:id/apply" element={<Apply />} />, { user: SANA });
    await screen.findByText(/my tdc resume: Sana – Analyst/);
    fireEvent.change(screen.getByLabelText(/a short note to Hire Co/), { target: { value: "I'd love to work on your data team." } });
    fireEvent.click(screen.getByRole("button", { name: "review" }));
    const box = await screen.findByRole("region", { name: "what Hire Co will see" });
    for (const t of ["Sana Student", "sana@x.pk", "0300", "Karachi", "your tdc resume “Sana – Analyst” (as it is now)", "I'd love to work on your data team."]) expect(box).toHaveTextContent(t);
    fireEvent.click(screen.getByRole("button", { name: "send application" }));
    expect(await screen.findByText("sent ✓")).toBeInTheDocument();
    const sent = calls.find((c) => c.method === "POST").init.body;
    expect(sent.get("tdcResumeId")).toBe("r1");
    expect(sent.get("coverLetter")).toBe("I'd love to work on your data team.");
    expect(sent.get("resume")).toBeNull();
  });
  test("a PDF over the limit is refused before upload, with the limit shown", async () => {
    mockFetch(routes());
    renderAt("/jobs/j1/apply", <Route path="/jobs/:id/apply" element={<Apply />} />, { user: SANA });
    await screen.findByText(/my tdc resume/);
    fireEvent.click(screen.getByLabelText("upload a PDF"));
    expect(screen.getByText("PDF only, up to 4 MB.")).toBeInTheDocument();
    const big = new File([new Uint8Array(5 * 1024 * 1024)], "cv.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText("resume PDF"), { target: { files: [big] } });
    expect(screen.getByRole("alert")).toHaveTextContent("the PDF can be up to 4 MB.");
    const doc = new File(["x"], "cv.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    fireEvent.change(screen.getByLabelText("resume PDF"), { target: { files: [doc] } });
    expect(screen.getByRole("alert")).toHaveTextContent("upload your resume as a PDF.");
  });
  test("already applied: the server's message is shown", async () => {
    mockFetch(routes({ "POST /jobs-web/apply/j1": [409, { code: "ALREADY_APPLIED", message: "you've already applied for this job" }] }));
    renderAt("/jobs/j1/apply", <Route path="/jobs/:id/apply" element={<Apply />} />, { user: SANA });
    await screen.findByText(/my tdc resume/);
    fireEvent.change(screen.getByLabelText(/a short note/), { target: { value: "a note that is long enough" } });
    fireEvent.click(screen.getByRole("button", { name: "review" }));
    fireEvent.click(await screen.findByRole("button", { name: "send application" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("you've already applied for this job");
  });
});

describe("my applications", () => {
  test("the statuses, as in the app", async () => {
    mockFetch({ "GET /jobs-web/my-applications": [200, { applications: [{ id: "a1", job: { id: "j1", title: "Data Analyst", company: "Hire Co" }, status: "shortlisted", statusLabel: "shortlisted", appliedAt: "2026-12-01T00:00:00Z" }, { id: "a2", job: { id: "j2", title: "Old Job", company: "X", removed: true }, status: "rejected", statusLabel: "not selected", appliedAt: "2026-11-01T00:00:00Z" }] }] });
    renderAt("/applications", <Route path="/applications" element={<MyApplications />} />, { user: SANA });
    expect(await screen.findByText("shortlisted")).toBeInTheDocument();
    expect(screen.getByText("not selected")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Data Analyst" })).toHaveAttribute("href", "/jobs/j1");
    expect(screen.queryByRole("link", { name: "Old Job" })).toBeNull();
  });
});

test("scholarships publicly show app programme dates and allow filtering", async () => {
  const calls = mockFetch({
    "GET /admin/exchange/all": [200, [
      { _id: "one", title: "Global Health", university: "Example University", location: "Italy", degree: "Masters", appStart: "2026-12-01", deadline: "2027-01-15", link: "example.org/apply", scholarship: { name: "Health Award", deadline: "2027-01-10T00:00:00Z" } },
      { _id: "two", title: "Engineering Exchange", location: "Germany", degree: "Exchange", link: "javascript:alert(1)" },
      { _id: "three", title: "Inactive programme", active: false },
    ]],
  });
  renderAt("/scholarships", <Route path="*" element={<App />} />, { user: null });
  expect(await screen.findByRole("heading", { name: "Global Health" })).toBeInTheDocument();
  expect(screen.getByText("1 Dec 2026")).toBeInTheDocument();
  expect(screen.getByText("15 Jan 2027")).toBeInTheDocument();
  expect(screen.getByText("10 Jan 2027")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Visit programme website" })).toHaveAttribute("href", "https://example.org/apply");
  expect(screen.queryByText("Inactive programme")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Degree"), { target: { value: "Exchange" } });
  expect(screen.queryByRole("heading", { name: "Global Health" })).not.toBeInTheDocument();
  expect(screen.getByText("Programme website unavailable")).toBeInTheDocument();
  expect(calls.map(({ path }) => path)).toEqual(["/api/admin/exchange/all"]);
});

test("the tdc portal shows public events and approved partner brands", async () => {
  mockFetch({
    "GET /events/feed": [200, { events: [{ _id: "e1", title: "Career Fair", city: "Karachi", date: "2027-01-15" }], pagination: { pages: 1 } }],
    "GET /brands": [200, [{ _id: "b1", name: "Campus Cafe", cities: ["Karachi"], category: "Food" }]],
  });
  renderAt("/events", <Route path="*" element={<App />} />, { user: null });
  expect(await screen.findByRole("heading", { name: "Career Fair" })).toBeInTheDocument();
  const nav = screen.getByRole("navigation", { name: "main" });
  fireEvent.click(nav.querySelector('a[href="/brands"]'));
  expect(await screen.findByRole("heading", { name: "Campus Cafe" })).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: "tdc home" })).toHaveLength(2);
});
