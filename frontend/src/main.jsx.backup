import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import Dashboard from "./Dashboard.jsx";
import Gate from "./Auth.jsx";
import Forecast from "./Forecast.jsx";
import Insights from "./Insights.jsx";
import DataWorkspace from "./DataWorkspace.jsx";
import "./styles.css";

const PAGES = {
  dashboard: "Dashboard",
  data: "Data workspace",
  insights: "AI insights",
  forecasting: "Forecasting",
  settings: "Settings",
};

const MESSAGES = {
  checking: "Checking the connection…",
  online: "Server and database connected",
  nodb: "Server connected, but the database isn’t ready. Open Postgres.app and run the migration.",
  offline: "Can’t reach the server. Start the backend, then check again.",
};

// The part after # in the address decides which page to show.
function currentPage() {
  const name = window.location.hash.slice(1);
  return Object.hasOwn(PAGES, name) ? name : "dashboard";
}

function usePage() {
  const [page, setPage] = useState(currentPage);
  useEffect(() => {
    const update = () => setPage(currentPage());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    document.title = `${PAGES[page]} · InsightIQ`;
  }, [page]);
  return page;
}

function Empty({ title, children }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Settings() {
  const [status, setStatus] = useState("checking");

  async function check() {
    setStatus("checking");
    try {
      const options = () => ({ signal: AbortSignal.timeout(5000) });
      const server = await fetch("/api/health", options());
      if (!server.ok) return setStatus("offline");
      const database = await fetch("/api/health/db", options());
      setStatus(database.ok ? "online" : "nodb");
    } catch {
      setStatus("offline");
    }
  }

  useEffect(() => {
    check();
  }, []);

  return (
    <Empty title="Connection">
      <p className={`status ${status}`} role="status">{MESSAGES[status]}</p>
      <button className="button" onClick={check} disabled={status === "checking"}>
        Check again
      </button>
    </Empty>
  );
}

const VIEWS = {
  dashboard: <Dashboard />,
  data: <DataWorkspace />,
  insights: <Insights />,
  forecasting: <Forecast />,
  settings: <Settings />,
};

function App() {
  const page = usePage();
  const heading = useRef(null);
  const first = useRef(page);
  // After navigating, move keyboard and screen-reader focus to the new page's title.
  useEffect(() => {
    if (page !== first.current) heading.current.focus();
    first.current = null;
  }, [page]);
  return (
    <div className="shell">
      <button className="skip" onClick={() => heading.current.focus()}>Skip to content</button>
      <header>
        <a className="brand" href="#dashboard">InsightIQ</a>
        <nav aria-label="Main">
          {Object.entries(PAGES).map(([id, label]) => (
            <a key={id} href={`#${id}`} aria-current={page === id ? "page" : undefined}>
              {label}
            </a>
          ))}
        </nav>
      </header>
      <main>
        <h1 ref={heading} tabIndex="-1">{PAGES[page]}</h1>
        {VIEWS[page]}
      </main>
    </div>
  );
}

// Shows a message instead of a blank screen if a page crashes while drawing.
class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert">
        <h1>Something went wrong</h1>
        <button className="button" onClick={() => window.location.reload()}>Reload</button>
      </main>
    );
  }
}

createRoot(document.getElementById("root")).render(
  <ErrorBoundary><Gate><App /></Gate></ErrorBoundary>
);
