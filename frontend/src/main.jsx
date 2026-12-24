import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const MESSAGES = {
  checking: "Checking the server…",
  online: "Server connected",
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
      setStatus(data.status === "ok" ? "online" : "offline");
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
