import React, { useState } from "react";

export default function DeleteAccount() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function remove() {
    if (!window.confirm("Delete your account and all your datasets? This can’t be undone.")) return;
    setError("");
    try {
      const response = await fetch("/api/auth/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (response.ok) return window.location.reload();
      const body = await response.json().catch(() => ({}));
      setError(typeof body.detail === "string" ? body.detail : "Couldn’t delete the account.");
    } catch {
      setError("Can’t reach the server.");
    }
  }

  return (
    <section className="panel">
      <h2>Delete my account</h2>
      <p>This removes your account and every dataset you uploaded.</p>
      <div className="controls">
        <label>
          Your password
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="danger" disabled={!password} onClick={remove}>Delete account</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
