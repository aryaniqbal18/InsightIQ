import React, { useEffect, useState } from "react";

async function auth(path, body) {
  const response = await fetch(`/api/auth/${path}`, {
    method: path === "me" ? "GET" : "POST",
    headers: body && { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof data?.detail === "string" ? data.detail : "Check your email, and use 8–128 characters for the password.";
    throw Object.assign(new Error(message), { status: response.status });
  }
  return data;
}

// Shows the login form until the backend confirms who you are.
export default function Gate({ children }) {
  const [user, setUser] = useState(undefined); // undefined = still checking
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    auth("me").then(setUser).catch((e) => {
      setUser(null);
      if (e.status !== 401) setError("Can’t reach the server. Start the backend, then reload.");
    });
  }, []);

  // If the login has expired, return to the form on the next page change.
  useEffect(() => {
    if (!user) return;
    const check = () => auth("me").catch((e) => {
      if (e.status !== 401) return;
      setMode("login");
      setUser(null);
    });
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [user]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      setUser(await auth(mode, form));
      setForm({ email: "", password: "" });
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  async function logout() {
    try {
      await auth("logout");
      setUser(null);
    } catch {
      window.alert("Couldn’t log out. Check that the backend is running.");
    }
  }

  if (user === undefined) return <p role="status">Loading…</p>;
  if (user) {
    return (
      <>
        <div className="account"><span>{user.email}</span><button onClick={logout}>Log out</button></div>
        {children}
      </>
    );
  }

  const field = (name, label, type, extra) => (
    <label>
      {label}
      <input type={type} required value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} {...extra} />
    </label>
  );

  return (
    <main className="login">
      <section className="hero">
        <h1 className="login-brand">InsightIQ</h1>
        <h2>Turn sales data into decisions.</h2>
        <ul>
          <li>Upload a CSV and check its quality</li>
          <li>Track revenue, profit and orders</li>
          <li>Ask questions grounded in your figures</li>
          <li>Forecast the months ahead</li>
        </ul>
      </section>
      <form className="panel" onSubmit={submit}>
        <h2>{mode === "login" ? "Log in" : "Create your account"}</h2>
        {field("email", "Email", "email", { autoComplete: "email" })}
        {field("password", "Password (at least 8 characters)", "password", {
          minLength: 8, maxLength: 128, autoComplete: mode === "login" ? "current-password" : "new-password",
        })}
        {error && <p role="alert">{error}</p>}
        <button className="button" disabled={busy}>{mode === "login" ? "Log in" : "Sign up"}</button>
        <button type="button" className="link" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
          {mode === "login" ? "New here? Create an account" : "Have an account? Log in"}
        </button>
      </form>
    </main>
  );
}
