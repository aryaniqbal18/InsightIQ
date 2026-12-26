import Legal from "./Legal.jsx";
import React, { useEffect, useState } from "react";
import { BarChart3, Sparkles, TrendingUp } from "lucide-react";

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

  const go = (next) => {
    if (next) { setMode(next); setError(""); }
    document.getElementById("auth").scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const jump = () => document.getElementById("features").scrollIntoView({ behavior: "smooth" });

  return (
    <main className="landing">
      <div className="top">
        <span className="brand"><b>IQ</b> InsightIQ</span>
        <div className="actions">
          <button className="link" onClick={jump}>Features</button>
          <button onClick={() => go("login")}>Log in</button>
          <button className="button" onClick={() => go("register")}>Sign up</button>
        </div>
      </div>
      <div className="hero">
        <div>
          <h1>Turn Your Business Data into <em>Actionable Insights</em></h1>
          <p>Upload your sales data, explore analytics, ask AI questions and forecast revenue, all in one place.</p>
          <blockquote>“Good decisions start with numbers you understand.”</blockquote>
          <button className="button" onClick={() => go("register")}>Get started →</button>
          <svg className="laptop" viewBox="0 0 420 240" aria-hidden="true">
            <rect x="45" y="8" width="330" height="205" rx="12" fill="#0b1824" stroke="#2b4a5c" strokeWidth="3" />
            {[60, 138, 216, 294].map((x) => <rect key={x} x={x} y="24" width="66" height="34" rx="5" fill="#13293a" />)}
            {[30, 48, 40, 66, 58, 84, 100].map((h, n) => <rect key={n} x={68 + n * 26} y={190 - h} width="15" height={h} rx="3" fill="#2dd4bf" />)}
            <circle cx="310" cy="135" r="34" fill="none" stroke="#38bdf8" strokeWidth="14" />
            <circle cx="310" cy="135" r="34" fill="none" stroke="#a78bfa" strokeWidth="14" strokeDasharray="70 214" />
            <path d="M5 218H415L390 232H30Z" fill="#24404f" />
          </svg>
        </div>
        <form id="auth" className="panel" onSubmit={submit}>
          <h2>{mode === "login" ? "Welcome back" : "Create your account"}</h2>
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
      </div>
      <div id="features" className="features">
        {[[BarChart3, "Data analytics", "Track revenue, profit and orders"], [Sparkles, "AI insights", "Get answers from your figures"], [TrendingUp, "Forecasting", "Estimate the months ahead"]].map(([Icon, title, text]) => (
          <div key={title}><span aria-hidden="true"><Icon size={24} /></span><p><strong>{title}</strong>{text}</p></div>
        ))}
      </div>
      <p className="note">By signing up you accept the Terms and Privacy notice below. Use sample data only.</p>
      <Legal />
      <footer>Designed and built by <strong>Aryan Iqbal</strong></footer>
    </main>
  );
}
