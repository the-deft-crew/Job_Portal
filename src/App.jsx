import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./auth";
import Layout from "./components/Layout";
import { Loading } from "./components/Status";
import About from "./pages/About";
import Apply from "./pages/Apply";
import Company from "./pages/Company";
import ForgotPassword from "./pages/ForgotPassword";
import Health from "./pages/Health";
import Home from "./pages/Home";
import JobDetail from "./pages/JobDetail";
import Jobs from "./pages/Jobs";
import Login from "./pages/Login";
import MyApplications from "./pages/MyApplications";
import NotFound from "./pages/NotFound";
import Scholarships from "./pages/Scholarships";
import StudentDirectory from "./pages/StudentDirectory";
import SignupInApp from "./pages/SignupInApp";

function SignedIn({ children }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="jobs" element={<Jobs />} />
        <Route path="scholarships" element={<Scholarships />} />
        <Route path="events" element={<StudentDirectory key="events" kind="events" />} />
        <Route path="brands" element={<StudentDirectory key="brands" kind="brands" />} />
        <Route path="jobs/:id" element={<JobDetail />} />
        <Route path="jobs/:id/apply" element={<SignedIn><Apply /></SignedIn>} />
        <Route path="companies/:slug" element={<Company />} />
        <Route path="health" element={<Health />} />
        <Route path="login" element={<Login />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="signup" element={<SignupInApp />} />
        <Route path="applications" element={<SignedIn><MyApplications /></SignedIn>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
