import React, { useEffect, useRef, useState } from "react";

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

async function get(path) {
  const response = await fetch(`/api/datasets${path}`);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof body.detail === "string" ? body.detail : "Check that the backend is running.");
  return body;
}

export default function Forecast() {
  const [datasets, setDatasets] = useState(null);
  const [dataset, setDataset] = useState(null);
  const [map, setMap] = useState({ date: "", revenue: "" });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const box = useRef(null);
  const of = (role) => (dataset?.columns ?? []).filter((c) => c.role === role);

  async function open(id) {
    setResult(null);
    setError("");
    try {
      const item = await get(`/${id}`);
      const names = (role) => item.columns.filter((c) => c.role === role).map((c) => c.name);
      setMap({
        date: names("date")[0] ?? "",
        revenue: names("numeric").find((n) => /revenue|sales|amount/i.test(n)) ?? "",
      });
      setDataset(item);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    get("").then((list) => {
      const ready = list.filter((d) => d.status === "ready");
      setDatasets(ready);
      if (ready.length) open(ready[0].id);
    }).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    setResult(null);
    setError("");
    if (!dataset || !map.date || !map.revenue) return;
    let stale = false;
    get(`/${dataset.id}/forecast?${new URLSearchParams(map)}`)
      .then((data) => !stale && setResult(data))
      .catch((e) => !stale && setError(e.message));
    return () => { stale = true; };
  }, [dataset, map]);

  useEffect(() => {
    const element = box.current;
    if (!result || !element) return;
    let library;
    let gone = false;
    import("plotly.js-basic-dist-min").then(({ default: Plotly }) => {
      if (gone) return;
      library = Plotly;
      const last = result.history.at(-1);
      const line = (name, key, color, dash) => ({
        type: "scatter",
        name,
        x: [last.month, ...result.forecast.map((f) => f.month)],
        y: [last.revenue, ...result.forecast.map((f) => f[key])],
        line: { color, dash },
      });
      Plotly.react(element, [
        { type: "scatter", name: "Actual", x: result.history.map((h) => h.month), y: result.history.map((h) => h.revenue), line: { color: "#38bdf8" } },
        line("Trend forecast", "trend", "#d97706", "dash"),
        line("Simple baseline", "baseline", "#64748b", "dot"),
      ], {
        margin: { l: 60, r: 10, t: 10, b: 60 },
        legend: { orientation: "h", y: 1.2 },
        dragmode: false,
        paper_bgcolor: "rgba(0,0,0,0)",
        plot_bgcolor: "rgba(0,0,0,0)",
        font: { color: "#b6c8d6" },
        xaxis: { type: "category", automargin: true, fixedrange: true },
        yaxis: { tickprefix: "₹", rangemode: "tozero", automargin: true, fixedrange: true },
      }, { responsive: true, displayModeBar: false, scrollZoom: false, doubleClick: false });
    });
    return () => { gone = true; library?.purge(element); };
  }, [result]);

  if (!dataset) {
    return (
      <section className="panel">
        <p>{error || (datasets?.length === 0 ? "Confirm a dataset in Data workspace first." : "Loading…")}</p>
        <a href="#data">Go to Data workspace</a>
      </section>
    );
  }

  const select = (key, label, role) => (
    <label>
      {label}
      <select value={map[key]} onChange={(e) => setMap({ ...map, [key]: e.target.value })}>
        <option value="">None</option>
        {of(role).map((c) => <option key={c.name}>{c.name}</option>)}
      </select>
    </label>
  );

  return (
    <>
      <div className="panel controls">
        <label>
          Dataset
          <select value={dataset.id} onChange={(e) => open(e.target.value)}>
            {datasets.map((d) => <option key={d.id} value={d.id}>{d.name} (#{d.id})</option>)}
          </select>
        </label>
        {select("date", "Date column", "date")}
        {select("revenue", "Revenue column", "numeric")}
      </div>
      {(!map.date || !map.revenue) && <p>Choose a date column and a revenue column.</p>}
      {error && <p role="alert">{error}</p>}
      {!result && !error && map.date && map.revenue && <p role="status">Calculating…</p>}
      {result && (
        <>
          <p>An estimate, not a guarantee. The trend is a straight line fitted to monthly revenue; the baseline repeats the last three months’ average.</p>
          <div className="chart" ref={box} role="img" aria-label="Actual and forecast revenue. Figures are in the table below." />
          {result.notes.map((note) => <p key={note}>{note}</p>)}
          <p>
            Average miss when tested on the last 3 months: trend {rupees.format(result.average_error.trend)}, baseline {rupees.format(result.average_error.baseline)}.{" "}
            <strong>The {result.better === "trend" ? "trend forecast" : "simple baseline"} did better in this test.</strong>
          </p>
          <div className="scroll">
            <table>
              <thead><tr><th>Month</th><th>Trend forecast</th><th>Baseline</th></tr></thead>
              <tbody>
                {result.forecast.map((f) => (
                  <tr key={f.month}><th scope="row">{f.month}</th><td>{rupees.format(f.trend)}</td><td>{rupees.format(f.baseline)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
