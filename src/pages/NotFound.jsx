import { Link } from "react-router-dom";
import useTitle from "../lib/useTitle";
export default function NotFound() {
  useTitle("page not found", { noindex: true });
  return <div className="empty-page"><h1>page not found</h1><Link className="btn btn-dark" to="/jobs">see open jobs</Link></div>;
}
