import React, { useEffect, useState } from "react";
import Chart from "./Chart.jsx";

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const show = (value) => (value === null || value === undefined ? "Not available" : rupees.format(value));

async function get(path) {
  const response = await fetch(`/api/datasets${path}`);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.detail || "Can’t load data. Check that the backend is running.");
  return body;
}

// Pick a likely column by name; the user can change it.
const pick = (columns, words) => columns.find((c) => words.some((w) => c.name.toLowerCase().includes(w)))?.name ?? "";

function Table({ title, heading, rows }) {
  return (
    <section>
      <h2>{title}</h2>
      {rows.length === 0 ? <p>Choose a suitable column to see this.</p> : (
        <div className="scroll">
          <table>
            <thead><tr><th>{heading}</th><th>Revenue</th><th>Profit</th></tr></thead>
            <tbody>
              {rows.map((r) => <tr key={r.label}><th scope="row">{r.label}</th><td>{show(r.revenue)}</td><td>{show(r.profit)}</td></tr>)}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function Dashboard() {
  const [datasets, setDatasets] = useState(null);
  const [dataset, setDataset] = useState(null);
  const [map, setMap] = useState({});
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [options, setOptions] = useState({});
  const [filters, setFilters] = useState({});
  const [range, setRange] = useState({ start: "", end: "" });
  const clear = () => { setFilters({}); setRange({ start: "", end: "" }); };

  async function open(id) {
    setError("");
    setResult(null);
    try {
      const [item, choices] = await Promise.all([get(`/${id}`), get(`/${id}/options`)]);
      setOptions(choices);
      clear();
      const numeric = item.columns.filter((c) => c.role === "numeric");
      setMap({
        revenue: pick(numeric, ["revenue", "sales", "amount"]),
        cost: pick(numeric, ["cost"]),
        order: pick(item.columns, ["order_id", "order id", "invoice"]),
        date: pick(item.columns.filter((c) => c.role === "date"), [""]),
        group: pick(item.columns.filter((c) => c.role === "category"), ["product", "category", "region", ""]),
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
    if (!dataset || !map.revenue) return setResult(null);
    let stale = false;
    const query = (keys) => {
      const params = new URLSearchParams(keys.filter((k) => map[k]).map((k) => [k, map[k]]));
      const picked = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
      params.set("filters", JSON.stringify(picked));
      if (map.date) {
        params.set("date", map.date);
        for (const [key, value] of Object.entries(range)) if (value) params.set(key, value);
      }
      return params;
    };
    const base = `/${dataset.id}`;
    setError("");
    Promise.all([
      get(`${base}/summary?${query(["revenue", "cost", "order"])}`),
      map.date ? get(`${base}/timeseries?${query(["date", "revenue", "cost"])}`) : [],
      map.group ? get(`${base}/breakdown?${query(["group", "revenue", "cost"])}`) : [],
    ]).then(([summary, trend, groups]) => !stale && setResult({ summary, trend, groups }))
      .catch((e) => !stale && setError(e.message));
    return () => { stale = true; };
  }, [dataset, map, filters, range]);

  if (error && !dataset) return <p role="alert">{error}</p>;
  if (datasets === null) return <p role="status">Loading…</p>;
  if (datasets.length === 0) {
    return (
      <section className="panel">
        <h2>No confirmed dataset yet</h2>
        <p>Add data and confirm its column types to see totals.</p>
        <a className="button" href="#data">Go to Data workspace</a>
      </section>
    );
  }

  const columns = dataset?.columns ?? [];
  const select = (key, label, role) => (
    <label>
      {label}
      <select value={map[key] ?? ""} onChange={(e) => { setMap({ ...map, [key]: e.target.value }); if (key === "date") setRange({ start: "", end: "" }); }}>
        <option value="">None</option>
        {columns.filter((c) => !role || c.role === role).map((c) => <option key={c.name}>{c.name}</option>)}
      </select>
    </label>
  );
  const s = result?.summary;

  return (
    <>
      <div className="panel controls">
        <label>
          Dataset
          <select value={dataset?.id ?? ""} onChange={(e) => open(e.target.value)}>
            {datasets.map((d) => <option key={d.id} value={d.id}>{d.name} (#{d.id})</option>)}
          </select>
        </label>
      </div>
      <details className="card">
        <summary>Column settings</summary>
        <div className="controls">
        {select("revenue", "Revenue column", "numeric")}
        {select("cost", "Cost column", "numeric")}
        {select("order", "Order ID column")}
        {select("date", "Date column", "date")}
        {select("group", "Group by")}
        </div>
      </details>
      <fieldset className="panel controls">
        <legend>Filters</legend>
        {["start", "end"].map((key) => (
          <label key={key}>
            {key === "start" ? "From" : "To"}
            <input type="date" value={range[key]} disabled={!map.date}
              onChange={(e) => setRange({ ...range, [key]: e.target.value })} />
          </label>
        ))}
        {Object.entries(options).map(([column, values]) => (
          <label key={column}>
            {column}
            <select value={filters[column] ?? ""} onChange={(e) => setFilters({ ...filters, [column]: e.target.value })}>
              <option value="">All</option>
              {values.map((v) => <option key={v}>{v}</option>)}
            </select>
          </label>
        ))}
        <button className="button" onClick={clear}>Clear filters</button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      {!map.revenue && <p>Choose a revenue column to see totals.</p>}
      {map.revenue && !s && !error && <p role="status">Calculating…</p>}
      {s && (
        <>
          <dl className="metrics">
            <div><dt>Revenue</dt><dd className="value">{show(s.revenue)}</dd><dd>Sum of the revenue column</dd></div>
            <div><dt>Profit</dt><dd className="value">{show(s.profit)}</dd><dd>Revenue minus cost, where both exist</dd></div>
            <div><dt>Orders</dt><dd className="value">{s.orders ?? "Not available"}</dd><dd>Unique order IDs with revenue</dd></div>
            <div><dt>Average order value</dt><dd className="value">{show(s.average_order_value)}</dd><dd>Revenue with an order ID, divided by orders</dd></div>
          </dl>
          <p className="note">Amounts are shown as rupees. Skipped: {s.rows_without_revenue} rows without revenue; {s.rows_without_profit} without cost for profit. Duplicate rows are included.</p>
          {result.trend.length === 0 && result.groups.length === 0 && s.revenue === null && <p role="status">No rows match these filters.</p>}
<div className="charts">
          {result.trend.length > 0 && <Chart title="Monthly revenue and profit" data={result.trend} type="scatter" />}
          {result.groups.length > 0 && <Chart title={`Top ${map.group} by revenue and profit`} data={result.groups} type="bar" />}
          </div>
          <details className="card">
          <summary>View data tables</summary>
          <Table title="Monthly trend" heading="Month" rows={result.trend} />
          <Table title={`Top 10 by ${map.group || "group"}`} heading={map.group || "Group"} rows={result.groups} />
          </details>
        </>
      )}
    </>
  );
}
