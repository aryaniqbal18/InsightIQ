import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const MESSAGES = {
  checking: "Checking the server…",
  online: "Server and database connected",
  nodb: "Server connected, but the database isn’t ready. Open Postgres.app and run the migration.",
  offline: "Can’t reach the server. Start the backend, then check again.",
};

function App() {
  const [status, setStatus] = useState("checking");

  async function checkServer() {
    setStatus("checking");
    try {
      const response = await fetch("/api/health", {
        signal: AbortSignal.timeout(5000),
      });
      const data = await response.json();
      if (data.status !== "ok") return setStatus("offline");

      const database = await fetch("/api/health/db", {
        signal: AbortSignal.timeout(5000),
      });
      setStatus(database.ok ? "online" : "nodb");
    } catch {
      setStatus("offline");
    }
  }

  // Run one check when the page first opens.
  useEffect(() => {
    checkServer();
  }, []);

  return (
    <main>
      <h1>InsightIQ</h1>
      <p>Your business intelligence workspace is ready to take shape.</p>
      <p className={`status ${status}`} role="status">
        {MESSAGES[status]}
      </p>
      <button onClick={checkServer} disabled={status === "checking"}>
        Check again
      </button>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
