import React, { useEffect, useState } from "react";

async function call(path, options) {
  const response = await fetch(`/api/datasets${path}`, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof body.detail === "string" ? body.detail : "Request failed. Check the backend.");
  return body;
}

const pick = (columns, words) => columns.find((c) => words.some((w) => c.name.toLowerCase().includes(w)))?.name ?? "";

export default function Insights() {
  const [datasets, setDatasets] = useState([]);
  const [dataset, setDataset] = useState(null);
  const [map, setMap] = useState({});
  const [question, setQuestion] = useState("Why did revenue change in the latest month?");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function open(id) {
    setResult(null);
    setError("");
    try {
      const item = await call(`/${id}`);
      const of = (role) => item.columns.filter((c) => c.role === role);
      setMap({
        revenue: pick(of("numeric"), ["revenue", "sales", "amount"]),
        cost: pick(of("numeric"), ["cost"]),
        order: pick(item.columns, ["order_id", "order id", "invoice"]),
        date: pick(of("date"), [""]),
      });
      setDataset(item);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    call("").then((list) => {
      const ready = list.filter((d) => d.status === "ready");
      setDatasets(ready);
      if (ready.length) open(ready[0].id);
    }).catch((e) => setError(e.message));
  }, []);

  async function ask() {
    setBusy(true);
    setError("");
    setResult(null);
    const columns = Object.fromEntries(Object.entries(map).filter(([, value]) => value));
    try {
      setResult(await call(`/${dataset.id}/insights`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, ...columns }),
      }));
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  if (!dataset) {
    return <section className="panel"><p>{error || "Confirm a dataset in Data workspace to ask about it."}</p><a href="#data">Go to Data workspace</a></section>;
  }

  const select = (key, label, role) => (
    <label>
      {label}
      <select disabled={busy} value={map[key]} onChange={(e) => { setMap({ ...map, [key]: e.target.value }); setResult(null); }}>
        <option value="">None</option>
        {dataset.columns.filter((c) => c.role === role).map((c) => <option key={c.name}>{c.name}</option>)}
      </select>
    </label>
  );

  return (
    <>
      <section className="panel">
        <div className="controls">
          <label>
            Dataset
            <select disabled={busy} value={dataset.id} onChange={(e) => open(e.target.value)}>
              {datasets.map((d) => <option key={d.id} value={d.id}>{d.name} (#{d.id})</option>)}
            </select>
          </label>
          {select("revenue", "Revenue column", "numeric")}
          {select("cost", "Cost column", "numeric")}
          {select("date", "Date column", "date")}
        </div>
        <label className="question">
          Your question
          <textarea rows="3" maxLength="500" value={question} onChange={(e) => setQuestion(e.target.value)} />
        </label>
        <div className="chips">
          {["Why did revenue change in the latest month?", "Which category is most profitable?", "What are the key business insights?"].map((q) => (
            <button key={q} disabled={busy} onClick={() => setQuestion(q)}>{q}</button>
          ))}
        </div>
        <p>Totals and category names are sent to Google Gemini; individual rows are not.</p>
        <button className="button" onClick={ask} disabled={busy || !map.revenue || question.trim().length < 3}>
          {busy ? "Asking Gemini…" : "Ask"}
        </button>
      </section>
      {error && <p role="alert">{error}</p>}
      {result && (
        <section>
          <h2>AI-generated answer</h2>
          <p className="answer">{result.answer}</p>
          <p><small>From {result.model}. It can be wrong: check the numbers against the figures below.</small></p>
          <details>
            <summary>Figures used</summary>
            <pre className="scroll">{JSON.stringify(result.figures, null, 2)}</pre>
          </details>
        </section>
      )}
    </>
  );
}
