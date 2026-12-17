// fix/health-jobs: the jobs site after the health check.
//   #10 no literal "&nearr;" text anywhere (it showed as text); the ↗ character instead, hidden from screen readers
//   #11 signed out, GET /jobs-web/me answers 200 { user: null }: the site shows signed out, no console error
import fs from "fs";
import path from "path";
import { describe, expect, test, vi } from "vitest";
import { screen } from "@testing-library/react";
import App from "../src/App";
import { mockFetch, renderAt, Route } from "./helpers";

const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(path.join(dir, f.name)) : [path.join(dir, f.name)]));

describe("health", () => {
  test("no literal &nearr; text left in the site's source", () => {
    const src = files(path.join(__dirname, "..", "src")).filter((f) => /\.(jsx?|tsx?)$/.test(f));
    const hits = src.filter((f) => fs.readFileSync(f, "utf8").includes("&nearr;"));
    expect(hits).toEqual([]);
    expect(fs.readFileSync(path.join(__dirname, "..", "src", "components", "Layout.jsx"), "utf8")).toMatch(/<span aria-hidden="true">↗<\/span>/);
  });

  test("the footer shows the arrow, not the entity's name", async () => {
    mockFetch({ "GET /jobs-web/me": [200, { user: null }], "GET *": [200, {}] });
    renderAt("/about", <Route path="*" element={<App />} />, {});
    const link = await screen.findByRole("link", { name: /Visit gettdc.pk/ });
    expect(link.textContent).toContain("↗");
    expect(link.textContent).not.toContain("&nearr;");
  });

  test("signed out: /jobs-web/me → { user: null } is not an error (no console error, the log-in link shows)", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch({ "GET /jobs-web/me": [200, { user: null }], "GET *": [200, {}] });
    renderAt("/about", <Route path="*" element={<App />} />, {});
    expect(await screen.findByRole("link", { name: "Log in" })).toBeTruthy();
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});
