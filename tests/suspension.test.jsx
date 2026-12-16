// feat/account-suspension (jobs site): a suspended student account gets a message, a sign out and "appeal in the app".
//   - every call sends x-tdc-suspension: 1, and the forwarder passes it on to the server
//   - log in → 403 ACCOUNT_SUSPENDED: the message with until (Karachi time) or "permanently", the reason, the app link
//   - signed in, a page's call answers the lock: the message on the page, signed out; "Sign out" clears it
import { describe, expect, test } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import App from "../src/App";
import Login from "../src/pages/Login";
import { karachiText, untilLine } from "../src/components/Suspended";
import { forwardHeaders } from "../middleware.js";
import { mockFetch, renderAt, Route } from "./helpers";

const locked = (o = {}) => ({ code: "ACCOUNT_SUSPENDED", accountStatus: "suspended", suspended: true, until: "2026-12-20T10:00:00.000Z", untilText: "20 Dec 2026, 3:00 pm (Karachi time)", permanent: false, reason: "misusing discount codes", message: "Your account is paused", ...o });

describe("the suspension message", () => {
  test("Karachi time on every device, or permanently", () => {
    expect(karachiText("2026-12-19T19:44:00Z")).toBe("20 Dec 2026, 12:44 am");
    expect(untilLine({ until: "2026-12-18T10:05:00Z" })).toBe("until 18 Dec 2026, 3:05 pm (Karachi time)");
    expect(untilLine({ untilText: "18 Dec 2026, 3:05 pm (Karachi time)" })).toBe("until 18 Dec 2026, 3:05 pm (Karachi time)");
    expect(untilLine({ permanent: true })).toBe("permanently");
  });

  test("the header on every call, and the forwarder passes it on", async () => {
    const calls = mockFetch({ "POST /jobs-web/login": [403, locked()] });
    renderAt("/login", <Route path="/login" element={<Login />} />, { user: null });
    fireEvent.change(screen.getByLabelText("email"), { target: { value: "s@uni.pk" } });
    fireEvent.change(screen.getByLabelText("password"), { target: { value: "pw" } });
    fireEvent.click(screen.getByRole("button", { name: "log in" }));
    await screen.findByTestId("suspended-note");
    expect(calls[0].init.headers["x-tdc-suspension"]).toBe("1");
    const h = forwardHeaders(new Request("https://jobs.gettdc.pk/api/jobs-web/me", { headers: { "x-tdc-suspension": "1", "x-other": "no" } }), {});
    expect(h["x-tdc-suspension"]).toBe("1");
    expect(h["x-other"]).toBeUndefined();
  });

  test("log in while suspended: until, the reason, appeal in the app; sign out clears it", async () => {
    mockFetch({ "POST /jobs-web/login": [403, locked()], "POST /jobs-web/logout": [200, { ok: true }] });
    renderAt("/login", <Route path="/login" element={<Login />} />, { user: null });
    fireEvent.change(screen.getByLabelText("email"), { target: { value: "s@uni.pk" } });
    fireEvent.change(screen.getByLabelText("password"), { target: { value: "pw" } });
    fireEvent.click(screen.getByRole("button", { name: "log in" }));
    const note = await screen.findByTestId("suspended-note");
    expect(screen.getByTestId("suspended-until")).toHaveTextContent("until 20 Dec 2026, 3:00 pm (Karachi time)");
    expect(note).toHaveTextContent("misusing discount codes");
    expect(note.querySelector("a")).toHaveAttribute("href", "https://go.gettdc.pk");
    expect(note).toHaveTextContent("appeal");
    // nobody was signed in (the log-in was refused): "Close", not "Sign out" (fix/suspension-check)
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByTestId("suspended-note")).toBeNull());
  });

  test("an older ban: permanently", async () => {
    mockFetch({ "POST /jobs-web/login": [403, { code: "ACCOUNT_BANNED", accountStatus: "banned", until: null, message: "closed" }] });
    renderAt("/login", <Route path="/login" element={<Login />} />, { user: null });
    fireEvent.change(screen.getByLabelText("email"), { target: { value: "s@uni.pk" } });
    fireEvent.change(screen.getByLabelText("password"), { target: { value: "pw" } });
    fireEvent.click(screen.getByRole("button", { name: "log in" }));
    expect(await screen.findByTestId("suspended-until")).toHaveTextContent("permanently");
  });

  test("signed in, then suspended: the message on the page and signed out", async () => {
    mockFetch({ "GET /jobs-web/my-applications": [401, locked({ until: null, untilText: null, permanent: true, reason: "a fake or duplicate account" })], "GET *": [200, {}] });
    renderAt("/applications", <Route path="*" element={<App />} />, { user: { name: "Sana", email: "s@uni.pk" } });
    const note = await screen.findByTestId("suspended-note");
    expect(note).toHaveTextContent("permanently");
    expect(note).toHaveTextContent("a fake or duplicate account");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Log out" })).toBeNull());
    expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy(); // a session was open: "Sign out"
  });
});
