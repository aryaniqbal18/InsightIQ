import React from "react";
import { createRoot } from "react-dom/client";

function App() {
  return (
    <main>
      <h1>InsightIQ</h1>
      <p>Your business intelligence workspace is ready to take shape.</p>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
