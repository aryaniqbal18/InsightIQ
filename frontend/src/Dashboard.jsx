import React, { useEffect, useState } from "react";
import Chart from "./Chart.jsx";
import CountUp from "./CountUp.jsx";
import { Trophy, Star, Percent } from "lucide-react";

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

// Change between the last two complete months in the current results.
function Change({ trend, field }) {
  const [before, last] = trend.filter((m) => !m.partial).slice(-2);
  if (!last || !(before[field] > 0) || last[field] === null) return null;
  const percent = ((last[field] - before[field]) / before[field]) * 100;
  return (
    <dd className={percent >= 0 ? "badge up" : "badge down"}>
      {percent >= 0 ? "▲" : "▼"} {Math.abs(percent).toFixed(1)}% · {last.label} vs {before.label}
    </dd>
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
  // Clicking a bar or slice filters the whole dashboard; clicking it again clears it.
  const pickGroup = options[map.group]
    ? (value) => setFilters((old) => ({ ...old, [map.group]: old[map.group] === value ? "" : value }))
    : undefined;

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
      {map.revenue && !s && !error && <div className="metrics" role="status" aria-label="Calculating">{[1, 2, 3, 4].map((n) => <div key={n} className="skeleton" />)}</div>}
      {s && (
        <>
          <dl className="metrics">
            <div><dt>Revenue</dt><dd className="value"><CountUp value={s.revenue} format={show} /></dd><dd>Sum of the revenue column</dd><Change trend={result.trend} field="revenue" /></div>
            <div><dt>Profit</dt><dd className="value"><CountUp value={s.profit} format={show} /></dd><dd>Revenue minus cost, where both exist</dd><Change trend={result.trend} field="profit" /></div>
            <div><dt>Orders</dt><dd className="value"><CountUp value={s.orders} format={String} /></dd><dd>Unique order IDs with revenue</dd></div>
            <div><dt>Average order value</dt><dd className="value"><CountUp value={s.average_order_value} format={show} /></dd><dd>Revenue with an order ID, divided by orders</dd></div>
          </dl>
          <div className="highlights">
            {result.trend.length > 0 && (() => {
              const best = result.trend.reduce((a, b) => (b.revenue > a.revenue ? b : a));
              return <div><span aria-hidden="true"><Trophy size={26} /></span><p>Best month<strong>{best.label}</strong>{show(best.revenue)}</p></div>;
            })()}
            {result.groups.length > 0 && (
              <div><span aria-hidden="true"><Star size={26} /></span><p>Top {map.group}<strong>{result.groups[0].label}</strong>{show(result.groups[0].revenue)}</p></div>
            )}
            {s.profit !== null && s.revenue > 0 && s.rows_without_profit === 0 && (
              <div><span aria-hidden="true"><Percent size={26} /></span><p>Profit margin<strong>{((s.profit / s.revenue) * 100).toFixed(1)}%</strong>of revenue kept</p></div>
            )}
          </div>
          <p className="note">Amounts are shown as rupees. Skipped: {s.rows_without_revenue} rows without revenue; {s.rows_without_profit} without cost for profit. Duplicate rows are included.</p>
          {result.trend.length === 0 && result.groups.length === 0 && s.revenue === null && <p role="status">No rows match these filters.</p>}
{pickGroup && <p className="note">Tip: click a bar or slice to filter by {map.group}.</p>}
<div className="charts">
          {result.trend.length > 0 && <Chart title="Monthly revenue and profit" data={result.trend} type="scatter" />}
          {result.groups.length > 0 && <Chart title={`Top ${map.group} by revenue and profit`} data={result.groups} type="bar" onPick={pickGroup} />}
          {result.groups.length > 0 && result.groups.every((g) => g.revenue >= 0) && <Chart title={`Revenue share of top ${map.group} values`} data={result.groups} type="donut" onPick={pickGroup} />}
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
