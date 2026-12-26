import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import FxProvider from "./components/FxProvider";
import Offline from "./components/layout/Offline";
import { AnimatePresence } from "framer-motion";
import { GuestBanner } from "./components/Guest";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import PageTransition from "./components/layout/PageTransition";
import NoirBackground from "./components/layout/NoirBackground";
import Loader from "./components/ui/Loader";
import { useAuthStore } from "./store/useAuthStore";
import ProtectedRoute from "./routes/ProtectedRoute";
import Landing from "./pages/Landing";
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const CaseHub = lazy(() => import("./pages/CaseHub"));
const CaseBriefing = lazy(() => import("./pages/CaseBriefing"));
import { lazy, Suspense } from "react";
import Boundary from "./components/ui/Boundary";
const Investigation = lazy(() => import("./pages/Investigation"));
import "./styles/community.css";
const Info = lazy(() => import("./pages/Info"));
const Settings = lazy(() => import("./pages/Settings"));
const Daily = lazy(() => import("./pages/Daily"));
const Leaderboard = lazy(() => import("./pages/Leaderboard"));
const Profile = lazy(() => import("./pages/Profile"));
const Replay = lazy(() => import("./pages/Replay"));
const Verdict = lazy(() => import("./pages/Verdict"));

const NotFound = lazy(() => import("./pages/NotFound"));
import "@fontsource/inter/latin-400.css";
import "@fontsource/bebas-neue/latin-400.css";
import "@fontsource/courier-prime/latin-400.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "./styles/index.css";
import "./styles/desk.css";
import "./styles/launch.css";
function App() {
  const location = useLocation();
  if (useAuthStore((s) => s.busy)) return <Loader full />;
  return (
    <FxProvider>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <Offline />
      <NoirBackground />
      <Navbar />
      <GuestBanner />
      <AnimatePresence mode="wait">
        <PageTransition key={location.pathname}>
          <Boundary>
            <Suspense fallback={<Loader />}>
              <Routes location={location}>
                {["privacy", "terms", "credits"].map((p) => (
                  <Route key={p} path={"/" + p} element={<Info page={p} />} />
                ))}
                <Route path="/" element={<Landing />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/profile/:userId" element={<Profile />} />
                <Route element={<ProtectedRoute />}>
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/daily" element={<Daily />} />
                  <Route path="/leaderboard" element={<Leaderboard />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/cases" element={<CaseHub />} />
                  <Route path="/cases/:caseId" element={<CaseBriefing />} />
                  <Route
                    path="/cases/:caseId/investigate"
                    element={<Investigation />}
                  />
                  <Route path="/cases/:caseId/replay" element={<Replay />} />
                  <Route path="/cases/:caseId/verdict" element={<Verdict />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </Boundary>
        </PageTransition>
      </AnimatePresence>
      <Footer />
    </FxProvider>
  );
}
if (import.meta.env.VITE_SENTRY_DSN)
  import("@sentry/react")
    .then((s) =>
      s.init({
        dsn: import.meta.env.VITE_SENTRY_DSN,
        sampleRate: 0.1,
        sendDefaultPii: false,
        beforeSend: (e) => ({
          event_id: e.event_id,
          timestamp: e.timestamp,
          level: "error",
          message: "CodeNoir client exception",
        }),
      }),
    )
    .catch(() => {});
useAuthStore.getState().restore();
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
