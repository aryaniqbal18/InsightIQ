import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const PAGES = {
  dashboard: "Dashboard",
  data: "Data workspace",
  insights: "AI insights",
  forecasting: "Forecasting",
  settings: "Settings",
};

const METRICS = [
  ["Revenue", "Sum of all sales amounts"],
  ["Profit", "Revenue minus cost"],
  ["Orders", "Count of unique order IDs"],
  ["Average order value", "Revenue divided by orders"],
];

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

function Dashboard() {
  return (
    <>
      <Empty title="No dataset yet">
        <p>Your charts and totals will appear once you add sales data.</p>
        <a className="button" href="#data">Go to Data workspace</a>
      </Empty>
      <dl className="metrics">
        {METRICS.map(([name, formula]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd className="value">No data</dd>
            <dd>{formula}</dd>
          </div>
        ))}
      </dl>
    </>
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
  data: (
    <Empty title="CSV upload is coming next">
      <p>You’ll be able to upload a file here, preview its rows and check for problems.</p>
    </Empty>
  ),
  insights: (
    <Empty title="Insights aren’t available yet">
      <p>AI findings will be added after uploads and dashboard totals work.</p>
    </Empty>
  ),
  forecasting: (
    <Empty title="Forecasting isn’t available yet">
      <p>Forecasts need dated sales history, which you can’t upload yet.</p>
    </Empty>
  ),
  settings: <Settings />,
};

function App() {
  const page = usePage();
  return (
    <div className="shell">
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
        <h1>{PAGES[page]}</h1>
        {VIEWS[page]}
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
