import { useEffect } from "react";
import { applySeo } from "./seo";
// the page's title, description, canonical URL and share tags (fix/jobs-site-launch: lib/seo.js)
//   useTitle("jobs", { description, path, image, type, noindex })   path defaults to the current one
export default function useTitle(title, { description, path, image, type, noindex } = {}) {
  useEffect(() => {
    applySeo({ title, description, path: path || window.location.pathname, image, type, noindex });
  }, [title, description, path, image, type, noindex]);
}
